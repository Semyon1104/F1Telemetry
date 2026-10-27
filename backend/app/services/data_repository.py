from __future__ import annotations

import re
from pathlib import Path
from typing import Iterable

import pandas as pd

DATA_DIR = Path(__file__).resolve().parents[2] / "data"

SESSION_FOLDERS: dict[str, str] = {
    "race": "race",
    "sprint": "sprint",
    "qualifying": "qualifying",
    "sprint_qualifying": "sprint qualifying",
    "practice_1": "practice_1",
    "practice_2": "practice_2",
    "practice_3": "practice_3",
}

_RACE_NUMBER = re.compile(r"^\s*(\d+(?:\.\d+)?)(?:\.|\s|$)")


def get_available_years(data_dir: Path = DATA_DIR) -> list[str]:
    if not data_dir.is_dir():
        return []
    return sorted(
        (entry.name for entry in data_dir.iterdir() if entry.is_dir() and entry.name.isdigit()),
        reverse=True,
    )


def get_available_races(year: str, data_dir: Path = DATA_DIR) -> list[dict[str, object]]:
    year_dir = _year_dir(year, data_dir)
    if year_dir is None:
        return []

    races: list[dict[str, object]] = []
    for entry in year_dir.iterdir():
        if not entry.is_dir():
            continue
        number = _race_number(entry.name)
        races.append(
            {
                "folder": entry.name,
                "name": entry.name.replace("-", " "),
                "number": number if number is not None else 999,
            }
        )
    return sorted(races, key=lambda race: float(race["number"]))


def resolve_race_folder(
    year: str,
    race_key: str,
    data_dir: Path = DATA_DIR,
) -> Path | None:
    """Resolve a folder by exact race number, including decimal rounds."""
    year_dir = _year_dir(year, data_dir)
    if year_dir is None:
        return None

    key = race_key.strip()
    if not key:
        return None

    folders = [entry for entry in year_dir.iterdir() if entry.is_dir()]
    lowered_key = key.lower()
    for folder in folders:
        if folder.name.lower() == lowered_key:
            return folder

    number_match = _RACE_NUMBER.match(key)
    if number_match:
        requested_number = float(number_match.group(1))
        for folder in folders:
            if _race_number(folder.name) == requested_number:
                return folder
        return None

    for folder in folders:
        if lowered_key in folder.name.lower():
            return folder
    return None


def session_folder_name(session: str) -> str:
    return SESSION_FOLDERS.get(session, SESSION_FOLDERS["race"])


def find_session_file(
    race_folder: Path,
    session: str,
    filenames: str | Iterable[str],
    fallback_sessions: Iterable[str] = (),
) -> Path | None:
    names = (filenames,) if isinstance(filenames, str) else tuple(filenames)
    session_names = [session_folder_name(session)]
    session_names.extend(session_folder_name(fallback) for fallback in fallback_sessions)

    for session_name in dict.fromkeys(session_names):
        for filename in names:
            candidate = race_folder / session_name / filename
            if candidate.is_file():
                return candidate
    return None


def dataframe_records(dataframe: pd.DataFrame) -> list[dict[str, object]]:
    cleaned = dataframe.astype(object).where(pd.notna(dataframe), None)
    return cleaned.to_dict(orient="records")


def read_csv_records(
    path: Path,
    separator: str = ",",
    fill_value: object | None = None,
) -> list[dict[str, object]]:
    dataframe = pd.read_csv(path, encoding="utf-8-sig", sep=separator)
    if fill_value is not None:
        dataframe = dataframe.fillna(fill_value)
    return dataframe_records(dataframe)


def _year_dir(year: str, data_dir: Path) -> Path | None:
    if not year.isdigit():
        return None
    year_dir = data_dir / year
    return year_dir if year_dir.is_dir() else None


def _race_number(folder_name: str) -> int | float | None:
    match = _RACE_NUMBER.match(folder_name)
    if not match:
        return None
    number = float(match.group(1))
    return int(number) if number.is_integer() else number
