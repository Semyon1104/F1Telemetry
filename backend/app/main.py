from __future__ import annotations

import json
import logging
import os
import re
import subprocess
import sys
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
from threading import RLock
from typing import Iterable

import pandas as pd
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from PIL import Image

from app.models.schemas import (
    LoadSessionRequest,
    ParseFastResultRequest,
    PlotRequest,
    RaceControlInterval,
    RaceControlUpdateRequest,
    UpdateSessionRequest,
)
from app.services.data_processor import DataProcessor
from app.services.data_repository import (
    DATA_DIR,
    SESSION_FOLDERS,
    dataframe_records,
    find_session_file,
    get_available_races,
    get_available_years,
    read_csv_records,
    resolve_race_folder,
    session_folder_name,
)
from fia_parser.downloader import download_session_pdfs

logger = logging.getLogger(__name__)

PARSERS_DIR = Path(__file__).resolve().parent.parent / "fia_parser"
PHOTOS_DIR = Path(__file__).resolve().parents[2] / "frontend" / "public" / "photos"
PARSER_TIMEOUT_SECONDS = 300
MAX_PHOTO_BYTES = 10 * 1024 * 1024
ALLOWED_PHOTO_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
ALLOWED_PHOTO_TYPES = {"image/png", "image/jpeg", "image/webp"}
DRIVER_CODE_PATTERN = re.compile(r"^[A-Za-z0-9_-]{1,20}$")
RACE_CONTROL_FILENAME = "race_control.json"
race_control_lock = RLock()

app = FastAPI(title="Racing Telemetry API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@dataclass(frozen=True)
class LoadedSession:
    info: dict[str, object]
    processor: DataProcessor | None


class SessionStore:
    """Keeps the currently selected session isolated behind a lock."""

    def __init__(self) -> None:
        self._lock = RLock()
        self._session: LoadedSession | None = None

    def get(self) -> LoadedSession | None:
        with self._lock:
            return self._session

    def replace(self, session: LoadedSession | None) -> None:
        with self._lock:
            self._session = session


session_store = SessionStore()


@app.exception_handler(Exception)
async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled API error: %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Внутренняя ошибка сервера"})


def get_session_types(year: str, race_folder: str) -> list[dict[str, str]]:
    race_dir = resolve_race_folder(year, race_folder)
    if race_dir is None:
        return []

    definitions = (
        ("race", "Гонка"),
        ("qualifying", "Квалификация"),
        ("sprint", "Спринт"),
        ("sprint_qualifying", "Спринт-квалификация"),
        ("practice_1", "Практика 1"),
        ("practice_2", "Практика 2"),
        ("practice_3", "Практика 3"),
    )
    return [
        {"id": session_id, "name": display_name}
        for session_id, display_name in definitions
        if (race_dir / session_folder_name(session_id)).is_dir()
    ]


def load_data(year: str, race_folder: str, session_type: str) -> LoadedSession | None:
    if session_type not in SESSION_FOLDERS:
        return None

    race_dir = resolve_race_folder(year, race_folder)
    if race_dir is None:
        return None

    info: dict[str, object] = {
        "year": year,
        "race_folder": race_dir.name,
        "session_type": session_type,
        "name": f"{race_dir.name.replace('-', ' ')} - {session_type}",
        "qualifying_data": None,
    }
    processor: DataProcessor | None = None

    if session_type in {"race", "sprint", "practice_1", "practice_2", "practice_3"}:
        lap_file = find_session_file(race_dir, session_type, "race_lap_analysis.csv")
        if lap_file is not None:
            processor = DataProcessor(lap_file)
    elif session_type in {"qualifying", "sprint_qualifying"}:
        qualifying_file = find_session_file(
            race_dir,
            session_type,
            "qualifying_classification.csv",
        )
        if qualifying_file is not None:
            info["qualifying_data"] = read_csv_records(qualifying_file)

    return LoadedSession(info=info, processor=processor)


def _run_parser(parser_name: str, arguments: Iterable[str]) -> dict[str, object]:
    parser_path = PARSERS_DIR / parser_name
    if not parser_path.is_file():
        return {"parser": parser_name, "status": "skipped", "reason": "файл не найден"}

    command = [sys.executable, str(parser_path), *arguments]
    logger.info("Running parser: %s", command)
    try:
        completed = subprocess.run(
            command,
            cwd=str(PARSERS_DIR),
            capture_output=True,
            text=True,
            timeout=PARSER_TIMEOUT_SECONDS,
            encoding="utf-8",
            errors="replace",
            env={**os.environ, "PYTHONIOENCODING": "utf-8", "PYTHONUTF8": "1"},
            check=False,
        )
    except subprocess.TimeoutExpired:
        logger.warning("Parser timed out: %s", parser_name)
        return {"parser": parser_name, "status": "timeout", "reason": "превышено время ожидания"}

    if completed.returncode != 0:
        logger.warning(
            "Parser failed: %s (code %s): %s",
            parser_name,
            completed.returncode,
            completed.stderr[-500:],
        )

    return {
        "parser": parser_name,
        "returncode": completed.returncode,
        "stdout": (completed.stdout or "")[-500:],
        "stderr": (completed.stderr or "")[-500:],
    }


def _collect_csv_files(directory: Path) -> list[str]:
    if not directory.is_dir():
        return []
    return sorted(
        str(csv_file.relative_to(DATA_DIR))
        for csv_file in directory.glob("*.csv")
        if csv_file.is_file()
    )


def _session_file(
    race_folder: Path,
    session: str,
    filenames: str | Iterable[str],
    fallback_sessions: Iterable[str] = (),
) -> Path | None:
    if session not in SESSION_FOLDERS:
        raise HTTPException(status_code=400, detail="Неизвестный тип сессии")
    return find_session_file(race_folder, session, filenames, fallback_sessions)


def _format_lap_position(value: object) -> str:
    if value is None or value == "" or pd.isna(value):
        return ""
    try:
        return str(int(float(value)))
    except (TypeError, ValueError):
        return str(value)


def _lap_chart_records(path: Path) -> list[dict[str, object]]:
    dataframe = pd.read_csv(path, encoding="utf-8-sig")
    for column in dataframe.columns:
        if column != "Lap":
            dataframe[column] = dataframe[column].map(_format_lap_position)
    return dataframe_records(dataframe)


def _driver_code(name: str) -> str:
    parts = name.split()
    return parts[-1][:3].upper() if parts else ""


def _drivers_by_number(race_folder: Path, session: str) -> dict[str, dict[str, str]]:
    fallback_sessions = () if session == "race" else ("race",)
    for filename in ("race_classification.csv", "race_fastest_laps.csv"):
        path = _session_file(race_folder, session, filename, fallback_sessions)
        if path is None:
            continue
        try:
            dataframe = pd.read_csv(path, encoding="utf-8-sig")
        except (OSError, pd.errors.ParserError, pd.errors.EmptyDataError):
            logger.warning("Failed to read driver numbers: %s", path)
            continue
        if not {"No", "Driver"}.issubset(dataframe.columns):
            continue

        drivers: dict[str, dict[str, str]] = {}
        for record in dataframe.to_dict(orient="records"):
            number = _format_lap_position(record.get("No"))
            name = str(record.get("Driver") or "").strip()
            if number and name:
                drivers[number] = {"code": _driver_code(name), "name": name}
        if drivers:
            return drivers
    return {}


def _race_control_path(year: str, race_key: str, session_type: str) -> Path | None:
    if session_type not in SESSION_FOLDERS:
        return None
    race_folder = resolve_race_folder(year, race_key)
    if race_folder is None:
        return None
    return race_folder / session_folder_name(session_type) / RACE_CONTROL_FILENAME


def _read_race_control(path: Path) -> list[dict[str, object]]:
    if not path.is_file():
        return []
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        logger.warning("Failed to read race control data: %s", path)
        return []

    raw_intervals = payload.get("intervals") if isinstance(payload, dict) else payload
    if not isinstance(raw_intervals, list):
        return []

    intervals: list[dict[str, object]] = []
    for item in raw_intervals:
        if not isinstance(item, dict):
            continue
        try:
            interval = RaceControlInterval(**item)
        except ValueError:
            continue
        intervals.append(interval.model_dump())
    return sorted(intervals, key=lambda item: (item["start_lap"], item["end_lap"], item["type"]))


def _write_race_control(path: Path, intervals: list[RaceControlInterval]) -> list[dict[str, object]]:
    unique: dict[tuple[str, int, int], RaceControlInterval] = {}
    for interval in intervals:
        unique[(interval.type, interval.start_lap, interval.end_lap)] = interval

    normalized = sorted(
        (interval.model_dump() for interval in unique.values()),
        key=lambda item: (item["start_lap"], item["end_lap"], item["type"]),
    )
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = path.with_name(f"{path.name}.tmp")
    temporary_path.write_text(
        json.dumps({"intervals": normalized}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    temporary_path.replace(path)
    return normalized


@app.get("/")
def root() -> dict[str, str]:
    return {"message": "Racing Telemetry API", "status": "running"}


@app.get("/api/years")
def get_years() -> dict[str, list[str]]:
    return {"years": get_available_years()}


@app.get("/api/races/{year}")
def get_races(year: str) -> dict[str, object]:
    return {"races": get_available_races(year), "year": year}


@app.get("/api/sessions/{year}/{race_folder}")
def get_sessions(year: str, race_folder: str) -> dict[str, list[dict[str, str]]]:
    return {"sessions": get_session_types(year, race_folder)}


@app.post("/api/load")
def load_race(request: LoadSessionRequest) -> dict[str, object]:
    loaded = load_data(request.year, request.race_folder, request.session_type)
    if loaded is None:
        session_store.replace(None)
        raise HTTPException(status_code=404, detail="Сессия не найдена")

    session_store.replace(loaded)
    return {
        "status": "success",
        "message": f"Загружена сессия: {loaded.info['name']}",
        "current": loaded.info,
    }


@app.get("/api/current")
def get_current() -> dict[str, object]:
    loaded = session_store.get()
    return {"current": loaded.info if loaded else None}


@app.get("/api/drivers")
def get_drivers() -> dict[str, list[dict[str, object]]]:
    loaded = session_store.get()
    if loaded is None:
        return {"drivers": []}

    if loaded.processor is not None:
        return {"drivers": loaded.processor.get_drivers_info()}

    qualifying_data = loaded.info.get("qualifying_data")
    if loaded.info.get("session_type") not in {"qualifying", "sprint_qualifying"}:
        return {"drivers": []}
    if not isinstance(qualifying_data, list):
        return {"drivers": []}

    drivers = sorted(
        {
            str(row["Driver"]).strip()
            for row in qualifying_data
            if isinstance(row, dict) and row.get("Driver")
        }
    )
    return {
        "drivers": [
            {"name": name, "code": _driver_code(name)}
            for name in drivers
        ]
    }


@app.post("/api/plot-data")
def get_plot_data(request: PlotRequest) -> dict[str, object]:
    loaded = session_store.get()
    if loaded is None or loaded.processor is None:
        raise HTTPException(status_code=409, detail="Данные гонки не загружены")
    if not request.selected_drivers:
        raise HTTPException(status_code=400, detail="Не выбраны гонщики")

    return loaded.processor.get_selected_drivers_data(request.selected_drivers)


@app.post("/api/reload")
def reload_data() -> dict[str, str]:
    loaded = session_store.get()
    if loaded is None:
        raise HTTPException(status_code=400, detail="Нет загруженной сессии")

    refreshed = load_data(
        str(loaded.info["year"]),
        str(loaded.info["race_folder"]),
        str(loaded.info["session_type"]),
    )
    if refreshed is None:
        raise HTTPException(status_code=500, detail="Не удалось обновить сессию")

    session_store.replace(refreshed)
    return {"message": "Данные обновлены", "status": "success"}


@app.post("/api/update-data")
def update_data() -> dict[str, object]:
    """Запускает основные парсеры для преобразования PDF в CSV."""
    results = [
        _run_parser(parser_name, ["--all"])
        for parser_name in (
            "qualifying_parser.py",
            "lap_parser.py",
            "fastest_laps_parser.py",
        )
    ]

    csv_files: list[str] = []
    if DATA_DIR.is_dir():
        for year_dir in DATA_DIR.iterdir():
            if not year_dir.is_dir() or not year_dir.name.isdigit():
                continue
            for race_dir in year_dir.iterdir():
                if not race_dir.is_dir():
                    continue
                for folder in ("race", "qualifying", "sprint", "sprint qualifying"):
                    csv_files.extend(_collect_csv_files(race_dir / folder))

    return {
        "status": "success" if csv_files else "warning",
        "message": f"Найдено CSV файлов: {len(csv_files)}",
        "csv_files": csv_files,
        "results": results,
    }


@app.post("/api/update-selected")
def update_selected_data(request: UpdateSessionRequest) -> dict[str, object]:
    year = request.year.strip()
    if not year or not request.race_folder.strip() or not request.session_type.strip():
        raise HTTPException(status_code=400, detail="Не указаны год, этап и тип сессии")
    if request.session_type not in SESSION_FOLDERS:
        raise HTTPException(status_code=400, detail="Неизвестный тип сессии")

    race_path = resolve_race_folder(year, request.race_folder)
    if race_path is None:
        raise HTTPException(status_code=404, detail="Папка этапа не найдена")

    session_path = race_path / session_folder_name(request.session_type)
    session_path.mkdir(parents=True, exist_ok=True)

    parser_names = (
        "qualifying_parser.py",
        "lap_parser.py",
        "fastest_laps_parser.py",
        "drivers_championship_parser.py",
        "constructors_championship_parser.py",
        "best_sector_parser.py",
        "all_sector_parser.py",
        "result_parser.py",
        "lap_chart_parser.py",
        "history_chart_parser.py",
        "result_practice_parser.py",
        "max_speed_parser.py",
    )
    arguments = [
        "--year",
        year,
        "--race",
        race_path.name,
        "--session",
        request.session_type,
    ]
    results = [
        _run_parser(
            parser_name,
            [*arguments, "--force"] if parser_name == "history_chart_parser.py" else arguments,
        )
        for parser_name in parser_names
    ]

    loaded = load_data(year, race_path.name, request.session_type)
    if loaded is not None:
        session_store.replace(loaded)

    failed_parsers = [
        str(result.get("parser"))
        for result in results
        if result.get("status") in {"timeout", "error", "skipped"}
        or int(result.get("returncode", 0) or 0) != 0
    ]
    message = f"Обработано {len(results)} парсеров"
    if failed_parsers:
        message += f", ошибки: {', '.join(failed_parsers)}"

    return {
        "status": "warning" if failed_parsers else "success",
        "message": message,
        "csv_files": _collect_csv_files(session_path),
        "results": results,
    }


@app.post("/api/download-selected")
def download_selected_data(request: LoadSessionRequest) -> dict[str, object]:
    year = request.year.strip()
    race_folder = request.race_folder.strip()
    session = request.session_type.strip()
    if not year.isdigit() or not race_folder or not session:
        raise HTTPException(status_code=400, detail="Не указаны год, этап и тип сессии")
    if session not in SESSION_FOLDERS:
        raise HTTPException(status_code=400, detail="Неизвестный тип сессии")

    race_path = resolve_race_folder(year, race_folder)
    if race_path is None or race_path.name.casefold() != race_folder.casefold():
        raise HTTPException(status_code=404, detail="Папка этапа не найдена")

    try:
        result = download_session_pdfs(int(year), race_path.name, session, DATA_DIR)
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except Exception as error:
        logger.exception("FIA download failed: %s", error)
        raise HTTPException(status_code=502, detail=f"Не удалось скачать PDF с FIA: {error}") from error

    downloaded = result["downloaded"]
    skipped = result["skipped"]
    failed = result["failed"]
    if failed:
        message = (
            f"Скачано {len(downloaded)} PDF, уже было {len(skipped)}, "
            f"ошибок: {len(failed)}"
        )
    elif downloaded:
        message = f"Скачано {len(downloaded)} PDF для выбранной сессии"
    else:
        message = "Все PDF для выбранной сессии уже скачаны"
    return {
        "status": "warning" if failed else "success",
        "message": message,
        "session_folder": str((race_path / session_folder_name(session)).relative_to(DATA_DIR)),
        "event_url": result["event_url"],
        "files": downloaded,
        "skipped_files": skipped,
        "failed": failed,
        "downloaded": len(downloaded),
        "skipped": len(skipped),
    }


@app.get("/api/fastest-laps/{race_key}")
def get_fastest_laps(race_key: str, year: str = "2026", session: str = "race") -> dict[str, object]:
    race_folder = resolve_race_folder(year, race_key)
    if race_folder is None:
        raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

    fallback_sessions = () if session == "sprint" else ("race", "sprint")
    csv_path = _session_file(
        race_folder,
        session,
        "race_fastest_laps.csv",
        fallback_sessions,
    )
    if csv_path is None:
        raise HTTPException(status_code=404, detail="Файл fastest laps не найден")

    return {"status": "success", "data": read_csv_records(csv_path)}


@app.get("/api/race-history/{race_key}")
def get_race_history(race_key: str, year: str = "2026", session: str = "race") -> dict[str, object]:
    race_folder = resolve_race_folder(year, race_key)
    if race_folder is None:
        raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

    fallback_sessions = () if session == "sprint" else ("race",)
    csv_path = _session_file(
        race_folder,
        session,
        ("history_chart.csv", "race_history_chart.csv"),
        fallback_sessions,
    )
    if csv_path is None:
        raise HTTPException(status_code=404, detail="Файл history chart не найден")

    return {"status": "success", "data": read_csv_records(csv_path)}


@app.get("/api/pit-stops/{race_key}")
def get_pit_stops(race_key: str, year: str = "2026", session: str = "race") -> dict[str, object]:
    if session not in SESSION_FOLDERS:
        raise HTTPException(status_code=400, detail="Unsupported session type")

    race_folder = resolve_race_folder(year, race_key)
    if race_folder is None:
        raise HTTPException(status_code=404, detail=f"Race not found: {race_key}")

    fallback_sessions = () if session == "sprint" else ("race",)
    csv_path = _session_file(
        race_folder,
        session,
        ("history_chart.csv", "race_history_chart.csv"),
        fallback_sessions,
    )
    if csv_path is None:
        raise HTTPException(status_code=404, detail="History chart file not found")

    try:
        dataframe = pd.read_csv(csv_path, encoding="utf-8-sig")
    except (OSError, pd.errors.ParserError, pd.errors.EmptyDataError) as error:
        raise HTTPException(status_code=500, detail="Failed to read history chart file") from error
    if not {"Lap", "DriverNo", "Gap"}.issubset(dataframe.columns):
        raise HTTPException(status_code=500, detail="History chart file has unexpected columns")

    drivers = _drivers_by_number(race_folder, session)
    pit_stops: dict[tuple[int, str], dict[str, object]] = {}
    for record in dataframe.to_dict(orient="records"):
        if str(record.get("Gap") or "").strip().upper() != "PIT":
            continue
        try:
            lap = int(float(record.get("Lap")))
        except (TypeError, ValueError):
            continue
        driver_no = _format_lap_position(record.get("DriverNo"))
        if lap <= 0 or not driver_no:
            continue
        driver = drivers.get(driver_no, {})
        pit_stops[(lap, driver_no)] = {
            "lap": lap,
            "driver_no": driver_no,
            "driver_code": driver.get("code", ""),
            "driver_name": driver.get("name", ""),
        }

    def sort_key(item: dict[str, object]) -> tuple[int, int, str]:
        driver_no = str(item["driver_no"])
        numeric_no = int(driver_no) if driver_no.isdigit() else 10**9
        return int(item["lap"]), numeric_no, driver_no

    return {
        "status": "success",
        "pit_stops": sorted(pit_stops.values(), key=sort_key),
    }


@app.get("/api/race-control/{race_key}")
def get_race_control(race_key: str, year: str = "2026", session: str = "race") -> dict[str, object]:
    if session not in SESSION_FOLDERS:
        raise HTTPException(status_code=400, detail="Unsupported session type")

    path = _race_control_path(year, race_key, session)
    if path is None:
        raise HTTPException(status_code=404, detail=f"Race not found: {race_key}")

    with race_control_lock:
        intervals = _read_race_control(path)

    return {"status": "success", "intervals": intervals}


@app.put("/api/race-control/{race_key}")
def update_race_control(race_key: str, request: RaceControlUpdateRequest) -> dict[str, object]:
    if request.session_type not in SESSION_FOLDERS:
        raise HTTPException(status_code=400, detail="Unsupported session type")

    path = _race_control_path(request.year, race_key, request.session_type)
    if path is None:
        raise HTTPException(status_code=404, detail=f"Race not found: {race_key}")

    with race_control_lock:
        intervals = _write_race_control(path, request.intervals)

    return {"status": "success", "intervals": intervals}


@app.get("/api/qualifying/{race_key}")
def get_qualifying(race_key: str, year: str = "2026") -> dict[str, object]:
    race_folder = resolve_race_folder(year, race_key)
    if race_folder is None:
        raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

    csv_path = _session_file(
        race_folder,
        "qualifying",
        "qualifying_classification.csv",
    )
    if csv_path is None:
        raise HTTPException(status_code=404, detail="Файл квалификации не найден")

    return {"status": "success", "data": read_csv_records(csv_path)}


@app.get("/api/race-result/{race_key}")
def get_race_result(
    race_key: str,
    year: str = "2026",
    session: str = "race",
) -> dict[str, object]:
    race_folder = resolve_race_folder(year, race_key)
    if race_folder is None:
        return {"status": "error", "message": "Race not found", "data": []}

    csv_path = _session_file(race_folder, session, "race_classification.csv")
    if csv_path is None:
        return {"status": "success", "data": []}

    return {"status": "success", "data": read_csv_records(csv_path)}


@app.post("/api/parse-fast-result")
def parse_fast_result(request: ParseFastResultRequest) -> dict[str, str]:
    if request.session_type not in SESSION_FOLDERS:
        raise HTTPException(status_code=400, detail="Неизвестный тип сессии")

    race_folder = resolve_race_folder(request.year, request.race_folder)
    if race_folder is None:
        raise HTTPException(status_code=404, detail="Папка этапа не найдена")

    session_folder = session_folder_name(request.session_type)
    image_path = race_folder / session_folder / "test.png"
    if not image_path.is_file():
        raise HTTPException(status_code=404, detail=f"test.png не найден: {image_path}")

    result = _run_parser("fast_result_parser.py", ["--path", str(image_path)])
    if result.get("returncode") == 0:
        return {
            "status": "success",
            "message": "Результаты успешно распознаны",
            "output": str(image_path.parent / "fast_result.xlsx"),
        }

    return {
        "status": "error",
        "message": str(result.get("stderr") or result.get("reason") or "Ошибка распознавания"),
    }


@app.get("/api/fast-result/{race_key}")
def get_fast_result(
    race_key: str,
    year: str = "2026",
    session: str = "race",
) -> dict[str, object]:
    race_folder = resolve_race_folder(year, race_key)
    if race_folder is None:
        raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

    csv_path = _session_file(race_folder, session, "fast_result.csv")
    if csv_path is None:
        return {"status": "success", "data": []}

    dataframe = pd.read_csv(csv_path, encoding="utf-8-sig")
    if dataframe.empty and len(dataframe.columns) > 0:
        drivers = dataframe.columns.tolist()
        dataframe = pd.DataFrame(
            {
                "Pos": [str(position) for position in range(1, len(drivers) + 1)],
                "Driver": drivers,
            }
        )

    return {"status": "success", "data": dataframe_records(dataframe)}


@app.post("/api/upload-driver-photo")
async def upload_driver_photo(
    driverCode: str = Form(...),
    photo: UploadFile = File(...),
) -> dict[str, str]:
    """Сохраняет фото гонщика и PNG-копию для карточек чемпионата."""
    code = driverCode.strip().lower()
    if not DRIVER_CODE_PATTERN.fullmatch(code):
        raise HTTPException(status_code=400, detail="Некорректный код гонщика")

    extension = Path(photo.filename or "").suffix.lower()
    if extension not in ALLOWED_PHOTO_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Неподдерживаемый формат")
    if photo.content_type not in ALLOWED_PHOTO_TYPES:
        raise HTTPException(status_code=400, detail="Неподдерживаемый тип файла")

    content = await photo.read(MAX_PHOTO_BYTES + 1)
    if len(content) > MAX_PHOTO_BYTES:
        raise HTTPException(status_code=413, detail="Файл слишком большой")
    if not content:
        raise HTTPException(status_code=400, detail="Пустой файл")

    try:
        with Image.open(BytesIO(content)) as image:
            image.verify()
    except (OSError, ValueError) as exc:
        raise HTTPException(status_code=400, detail="Файл не является изображением") from exc

    PHOTOS_DIR.mkdir(parents=True, exist_ok=True)
    (PHOTOS_DIR / f"{code}{extension}").write_bytes(content)

    if extension != ".png":
        try:
            with Image.open(BytesIO(content)) as image:
                image.convert("RGB").save(PHOTOS_DIR / f"{code}.png", "PNG")
        except (OSError, ValueError) as exc:
            raise HTTPException(
                status_code=400,
                detail="Не удалось преобразовать изображение",
            ) from exc

    return {"status": "success", "message": f"Фото для {driverCode} загружено"}


@app.get("/api/drivers-championship/{race_key}")
def get_drivers_championship(
    race_key: str,
    year: str = "2026",
    session: str = "race",
) -> dict[str, object]:
    race_folder = resolve_race_folder(year, race_key)
    if race_folder is None:
        raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

    csv_path = _session_file(
        race_folder,
        session,
        "drivers_championship.csv",
        ("race",) if session != "race" else (),
    )
    if csv_path is None:
        return {"status": "error", "message": "Файл чемпионата не найден", "data": []}

    return {"status": "success", "data": read_csv_records(csv_path, ";")}


@app.get("/api/constructors-championship/{race_key}")
def get_constructors_championship(
    race_key: str,
    year: str = "2026",
    session: str = "race",
) -> dict[str, object]:
    race_folder = resolve_race_folder(year, race_key)
    if race_folder is None:
        raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

    csv_path = _session_file(
        race_folder,
        session,
        "constructors_championship.csv",
        ("race",) if session != "race" else (),
    )
    if csv_path is None:
        return {
            "status": "error",
            "message": "Файл чемпионата конструкторов не найден",
            "data": [],
        }

    return {"status": "success", "data": read_csv_records(csv_path)}


@app.get("/api/lap-chart/{race_key}")
def get_lap_chart(
    race_key: str,
    year: str = "2026",
    session: str = "race",
) -> dict[str, object]:
    race_folder = resolve_race_folder(year, race_key)
    if race_folder is None:
        raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

    csv_path = _session_file(
        race_folder,
        session,
        "lapchart.csv",
        ("race",) if session != "race" else (),
    )
    if csv_path is None:
        return {"status": "error", "message": "Файл lap chart не найден", "data": []}

    return {"status": "success", "data": _lap_chart_records(csv_path)}


@app.get("/api/best-sectors/{race_key}")
def get_best_sectors(
    race_key: str,
    year: str = "2026",
    session: str = "race",
) -> dict[str, object]:
    race_folder = resolve_race_folder(year, race_key)
    if race_folder is None:
        raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

    csv_path = _session_file(race_folder, session, "best_sector_times.csv")
    if csv_path is None:
        return {"status": "error", "message": "Файл best sector times не найден", "data": []}

    return {"status": "success", "data": read_csv_records(csv_path)}


@app.get("/api/sector-analysis/{race_key}")
def get_sector_analysis(
    race_key: str,
    year: str = "2026",
    session: str = "race",
) -> dict[str, object]:
    race_folder = resolve_race_folder(year, race_key)
    if race_folder is None:
        raise HTTPException(status_code=404, detail="Race not found")

    csv_path = _session_file(race_folder, session, "sector_analysis.csv")
    if csv_path is None:
        return {"status": "error", "message": "CSV not found", "data": []}

    return {"status": "success", "data": read_csv_records(csv_path, fill_value="")}


@app.get("/api/practice-data/{race_key}")
def get_practice_data(
    race_key: str,
    year: str = "2026",
    practice: str = "practice_1",
) -> dict[str, object]:
    if practice not in {"practice_1", "practice_2", "practice_3"}:
        raise HTTPException(status_code=400, detail="Неизвестный тип практики")

    race_folder = resolve_race_folder(year, race_key)
    if race_folder is None:
        raise HTTPException(status_code=404, detail="Race not found")

    csv_path = _session_file(race_folder, practice, "race_lap_analysis.csv")
    if csv_path is None:
        return {"status": "error", "message": "Practice data not found", "data": []}

    return {"status": "success", "data": read_csv_records(csv_path)}


@app.get("/api/max-speeds/{race_key}")
def get_max_speeds(
    race_key: str,
    year: str = "2026",
    session: str = "race",
) -> dict[str, object]:
    race_folder = resolve_race_folder(year, race_key)
    if race_folder is None:
        raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

    csv_path = _session_file(race_folder, session, "max_speeds.csv")
    if csv_path is None:
        return {"status": "error", "message": "Файл max_speeds не найден", "data": []}

    return {"status": "success", "data": read_csv_records(csv_path)}
