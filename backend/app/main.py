import uvicorn
import subprocess
import sys
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
import traceback
import pandas as pd
from app.services.data_processor import DataProcessor
from app.models.schemas import PlotRequest

app = FastAPI(title="Racing Telemetry API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATA_DIR = Path(__file__).parent.parent / "data"

current_processor = None
current_file_info = None


def get_available_years():
    """Возвращает список доступных годов"""
    years = []
    if not DATA_DIR.exists():
        return years

    for item in DATA_DIR.iterdir():
        if item.is_dir() and item.name.isdigit():
            years.append(item.name)

    return sorted(years, reverse=True)


def get_available_races(year: str):
    """Возвращает список доступных этапов для указанного года"""
    year_dir = DATA_DIR / year
    if not year_dir.exists():
        return []

    races = []
    for item in year_dir.iterdir():
        if item.is_dir():
            # Извлекаем номер этапа из имени папки
            import re
            match = re.search(r'(\d+)', item.name)
            race_number = int(match.group(1)) if match else 999

            races.append({
                "folder": item.name,
                "name": item.name.replace('-', ' ').title(),
                "number": race_number
            })

    return sorted(races, key=lambda x: x['number'])


def get_session_types(year: str, race_folder: str):
    """Возвращает доступные типы сессий"""
    race_dir = DATA_DIR / year / race_folder
    if not race_dir.exists():
        return []

    session_types = []

    # Папки с пробелами в названиях
    if (race_dir / "race" / "race_lap_analysis.csv").exists():
        session_types.append({"id": "race", "name": "Гонка"})
    if (race_dir / "qualifying" / "qualifying_classification.csv").exists():
        session_types.append({"id": "qualifying", "name": "Квалификация"})
    if (race_dir / "sprint" / "race_lap_analysis.csv").exists():
        session_types.append({"id": "sprint", "name": "Спринт"})
    if (race_dir / "sprint qualifying" / "qualifying_classification.csv").exists():
        session_types.append({"id": "sprint_qualifying", "name": "Спринт-квалификация"})

    return session_types


def load_data(year: str, race_folder: str, session_type: str):
    """Загружает данные для указанной сессии"""
    global current_processor, current_file_info

    try:
        race_dir = DATA_DIR / year / race_folder

        if session_type == "race":
            file_path = race_dir / "race" / "race_lap_analysis.csv"
            if not file_path.exists():
                raise FileNotFoundError(f"Файл гонки не найден: {file_path}")

            current_processor = DataProcessor(str(file_path))
            current_file_info = {
                "year": year,
                "race_folder": race_folder,
                "session_type": "race",
                "name": f"{race_folder.replace('-', ' ').title()} - Гонка"
            }
            print(f"✅ Загружена гонка: {len(current_processor.laps)} кругов, {len(current_processor.drivers)} гонщиков")



        elif session_type == "qualifying":

            file_path = race_dir / "qualifying" / "qualifying_classification.csv"

            if not file_path.exists():
                raise FileNotFoundError(f"Файл квалификации не найден: {file_path}")

            current_file_info = {

                "year": year,

                "race_folder": race_folder,

                "session_type": "qualifying",

                "name": f"{race_folder.replace('-', ' ').title()} - Квалификация"

            }

            # Загружаем данные квалификации для отображения

            df = pd.read_csv(file_path, encoding='utf-8-sig')

            # Заменяем NaN на None для корректной JSON сериализации

            df = df.replace({pd.NA: None, float('nan'): None})

            df = df.where(pd.notna(df), None)

            current_processor = None

            current_file_info["qualifying_data"] = df.to_dict('records')

            print(f"✅ Загружена квалификация: {len(df)} записей")


        elif session_type == "sprint":

            file_path = race_dir / "sprint" / "race_lap_analysis.csv"
            if not file_path.exists():
                raise FileNotFoundError(f"Файл спринта не найден: {file_path}")

            current_processor = DataProcessor(str(file_path))
            current_file_info = {
                "year": year,
                "race_folder": race_folder,
                "session_type": "sprint",
                "name": f"{race_folder.replace('-', ' ').title()} - Спринт"
            }
            print(f"✅ Загружен спринт: {len(current_processor.laps)} кругов, {len(current_processor.drivers)} гонщиков")



        elif session_type == "sprint_qualifying":

            file_path = race_dir / "sprint qualifying" / "qualifying_classification.csv"

            if not file_path.exists():
                raise FileNotFoundError(f"Файл спринт-квалификации не найден: {file_path}")

            current_file_info = {

                "year": year,

                "race_folder": race_folder,

                "session_type": "sprint_qualifying",

                "name": f"{race_folder.replace('-', ' ').title()} - Спринт-квалификация"

            }

            df = pd.read_csv(file_path, encoding='utf-8-sig')

            # Заменяем NaN на None для корректной JSON сериализации

            df = df.replace({pd.NA: None, float('nan'): None})

            df = df.where(pd.notna(df), None)

            current_processor = None

            current_file_info["qualifying_data"] = df.to_dict('records')

            print(f"✅ Загружена спринт-квалификация: {len(df)} записей")

        return True

    except Exception as e:
        print(f"❌ Ошибка: {e}")
        current_processor = None
        current_file_info = None
        return False


@app.get("/")
async def root():
    return {"message": "Racing Telemetry API", "status": "running"}


@app.get("/api/years")
async def get_years():
    """Получить список доступных годов"""
    years = get_available_years()
    return {"years": years}


@app.get("/api/races/{year}")
async def get_races(year: str):
    """Получить список этапов для указанного года"""
    races = get_available_races(year)
    return {"races": races, "year": year}


@app.get("/api/sessions/{year}/{race_folder}")
async def get_sessions(year: str, race_folder: str):
    """Получить доступные типы сессий для этапа"""
    sessions = get_session_types(year, race_folder)
    return {"sessions": sessions}


@app.post("/api/load")
async def load_race(request: dict):
    """Загрузить указанную сессию"""
    year = request.get('year')
    race_folder = request.get('race_folder')
    session_type = request.get('session_type')

    if not year or not race_folder or not session_type:
        raise HTTPException(status_code=400, detail="Не указаны год, этап и тип сессии")

    success = load_data(year, race_folder, session_type)
    if success:
        return {
            "status": "success",
            "message": f"Загружена сессия: {current_file_info['name']}",
            "current": current_file_info
        }
    else:
        raise HTTPException(status_code=404, detail="Файл не найден")


@app.get("/api/current")
async def get_current():
    """Получить информацию о текущей загруженной сессии"""
    if current_file_info:
        return {"current": current_file_info}
    return {"current": None}


@app.get("/api/drivers")
async def get_drivers():
    """Получить список гонщиков (только для гонки и спринта)"""
    if current_processor is None:
        if current_file_info and current_file_info.get('session_type') in ['qualifying', 'sprint_qualifying']:
            raise HTTPException(status_code=400, detail="Для квалификации список гонщиков будет доступен позже")
        raise HTTPException(status_code=500, detail="Данные не загружены")

    drivers_info = current_processor.get_drivers_info()
    return {"drivers": drivers_info}


@app.post("/api/plot-data")
async def get_plot_data(request: PlotRequest):
    """Получить данные для графика (только для гонки и спринта)"""
    if current_processor is None:
        raise HTTPException(status_code=500, detail="Данные гонки не загружены")
    if not request.selected_drivers:
        raise HTTPException(status_code=400, detail="Не выбраны гонщики")

    data = current_processor.get_selected_drivers_data(request.selected_drivers)
    return data


@app.post("/api/reload")
async def reload_data():
    """Перезагрузить текущие данные"""
    if current_file_info:
        success = load_data(
            current_file_info["year"],
            current_file_info["race_folder"],
            current_file_info["session_type"]
        )
        if success:
            return {"message": "Данные обновлены", "status": "success"}
    return {"message": "Ошибка обновления", "status": "error"}, 500


@app.post("/api/update-data")
async def update_data():
    """Запускает парсеры для преобразования PDF в CSV"""
    try:
        parsers_dir = Path(__file__).parent.parent / "fia_parser"

        qualifying_parser = parsers_dir / "qualifying_parser.py"
        lap_parser = parsers_dir / "lap_parser.py"

        if not qualifying_parser.exists():
            raise HTTPException(status_code=404, detail=f"Парсер квалификации не найден: {qualifying_parser}")
        if not lap_parser.exists():
            raise HTTPException(status_code=404, detail=f"Парсер покруговки не найден: {lap_parser}")

        print(f"\n{'=' * 60}")
        print(f"🔄 ЗАПУСК ПАРСЕРОВ ЧЕРЕЗ API")
        print(f"{'=' * 60}")
        print(f"📁 Папка парсеров: {parsers_dir}")
        print(f"📁 Папка данных: {Path(__file__).parent.parent / 'data'}")
        print(f"{'=' * 60}\n")

        results = []
        csv_files = []

        # Запускаем парсер квалификации
        print(f"📊 Запуск qualifying_parser.py...")
        result_q = subprocess.run(
            [sys.executable, str(qualifying_parser), "--all"],
            cwd=str(parsers_dir),
            capture_output=True,
            text=True,
            timeout=300,
            encoding='utf-8',
            errors='replace'
        )

        print(f"   Код возврата: {result_q.returncode}")
        print(f"   STDOUT:")
        print(result_q.stdout)
        if result_q.stderr:
            print(f"   STDERR:")
            print(result_q.stderr)

        results.append({
            "parser": "qualifying_parser",
            "returncode": result_q.returncode,
            "stdout": result_q.stdout,
            "stderr": result_q.stderr
        })

        # Запускаем парсер покруговки
        print(f"\n📊 Запуск lap_parser.py...")
        result_l = subprocess.run(
            [sys.executable, str(lap_parser), "--all"],
            cwd=str(parsers_dir),
            capture_output=True,
            text=True,
            timeout=300,
            encoding='utf-8',
            errors='replace'
        )

        print(f"   Код возврата: {result_l.returncode}")
        print(f"   STDOUT:")
        print(result_l.stdout)
        if result_l.stderr:
            print(f"   STDERR:")
            print(result_l.stderr)

        results.append({
            "parser": "lap_parser",
            "returncode": result_l.returncode,
            "stdout": result_l.stdout,
            "stderr": result_l.stderr
        })

        # Собираем информацию о созданных CSV
        data_dir = Path(__file__).parent.parent / "data"
        for year_dir in data_dir.iterdir():
            if year_dir.is_dir() and year_dir.name.isdigit():
                for gp_dir in year_dir.iterdir():
                    if gp_dir.is_dir():
                        for subdir in ['race', 'qualifying', 'sprint', 'sprint qualifying']:
                            subdir_path = gp_dir / subdir
                            if subdir_path.exists():
                                for csv_file in subdir_path.glob("*.csv"):
                                    csv_files.append(str(csv_file.relative_to(data_dir)))

        print(f"\n{'=' * 60}")
        print("📊 ИТОГИ ВЫПОЛНЕНИЯ:")
        print(f"{'=' * 60}")
        print(f"📁 Найдено CSV файлов: {len(csv_files)}")
        for f in csv_files:
            print(f"   📄 {f}")
        print(f"{'=' * 60}\n")

        return {
            "status": "success" if csv_files else "warning",
            "message": f"Найдено CSV файлов: {len(csv_files)}",
            "csv_files": csv_files,
            "results": results
        }

    except subprocess.TimeoutExpired:
        raise HTTPException(status_code=408, detail="Превышено время ожидания")
    except Exception as e:
        print(f"❌ Ошибка: {e}")
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
