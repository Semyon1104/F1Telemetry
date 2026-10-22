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
from fastapi import FastAPI, HTTPException, File, UploadFile, Form
import shutil
print(f"Бэкенд использует Python: {sys.executable}")
import numpy as np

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
                "name": item.name.replace('-', ' '),
                "number": race_number
            })

    return sorted(races, key=lambda x: x['number'])


def get_session_types(year: str, race_folder: str):
    """Возвращает доступные типы сессий (просто по наличию папок)"""
    race_dir = DATA_DIR / year / race_folder
    if not race_dir.exists():
        return []

    session_types = []

    # Проверяем наличие папок (даже если они пустые)
    if (race_dir / "race").exists():
        session_types.append({"id": "race", "name": "Гонка"})
    if (race_dir / "qualifying").exists():
        session_types.append({"id": "qualifying", "name": "Квалификация"})
    if (race_dir / "sprint").exists():
        session_types.append({"id": "sprint", "name": "Спринт"})
    if (race_dir / "sprint qualifying").exists():
        session_types.append({"id": "sprint_qualifying", "name": "Спринт-квалификация"})

    # Добавляем практики
    if (race_dir / "practice_1").exists():
        session_types.append({"id": "practice_1", "name": "Практика 1"})
    if (race_dir / "practice_2").exists():
        session_types.append({"id": "practice_2", "name": "Практика 2"})
    if (race_dir / "practice_3").exists():
        session_types.append({"id": "practice_3", "name": "Практика 3"})

    return session_types


def load_data(year: str, race_folder: str, session_type: str):
    global current_processor, current_file_info

    try:
        race_dir = DATA_DIR / year / race_folder
        session_folder_map = {
            'race': 'race',
            'sprint': 'sprint',
            'qualifying': 'qualifying',
            'sprint_qualifying': 'sprint qualifying',
            'practice_1': 'practice_1',
            'practice_2': 'practice_2',
            'practice_3': 'practice_3',
        }
        session_folder = session_folder_map.get(session_type, 'race')
        folder_path = race_dir / session_folder

        # Всегда создаём информацию о сессии, даже если CSV нет
        current_file_info = {
            "year": year,
            "race_folder": race_folder,
            "session_type": session_type,
            "name": f"{race_folder.replace('-', ' ')} - {session_type}",
            "qualifying_data": None
        }

        # Пытаемся загрузить данные
        if session_type in ['race', 'sprint', 'practice_1', 'practice_2', 'practice_3']:
            lap_file = folder_path / "race_lap_analysis.csv"
            if lap_file.exists():
                current_processor = DataProcessor(str(lap_file))
            else:
                current_processor = None

        elif session_type in ['qualifying', 'sprint_qualifying']:
            qualifying_file = folder_path / "qualifying_classification.csv"
            if qualifying_file.exists():
                df = pd.read_csv(qualifying_file, encoding='utf-8-sig')
                df = df.replace({pd.NA: None, float('nan'): None})
                df = df.where(pd.notna(df), None)
                current_file_info["qualifying_data"] = df.to_dict('records')
            current_processor = None

        return True

    except Exception as e:
        print(f"Load error: {e}")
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
    """Получить список гонщиков"""
    try:
        if current_processor is not None:
            drivers_info = current_processor.get_drivers_info()
            return {"drivers": drivers_info}

        # Если нет current_processor, но есть данные квалификации
        if current_file_info:
            session_type = current_file_info.get('session_type')
            if session_type in ['qualifying', 'sprint_qualifying']:
                qualifying_data = current_file_info.get('qualifying_data')
                if qualifying_data and len(qualifying_data) > 0:
                    drivers = list(set([row.get('Driver') for row in qualifying_data if row.get('Driver')]))
                    drivers_info = [{"name": name, "code": name.split()[-1][:3].upper()} for name in drivers]
                    return {"drivers": drivers_info}

        # Если нет данных, возвращаем пустой список
        return {"drivers": []}

    except Exception as e:
        print(f"Error in get_drivers: {e}")
        return {"drivers": []}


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
        fastest_laps_parser = parsers_dir / "fastest_laps_parser.py"
        # После fastest_laps_parser, добавь:
        championship_parser = parsers_dir / "drivers_championship_parser.py"

        if not qualifying_parser.exists():
            raise HTTPException(status_code=404, detail=f"Парсер квалификации не найден: {qualifying_parser}")
        if not lap_parser.exists():
            raise HTTPException(status_code=404, detail=f"Парсер покруговки не найден: {lap_parser}")
        if not fastest_laps_parser.exists():
            raise HTTPException(status_code=404, detail=f"Парсер fastest laps не найден: {fastest_laps_parser}")

        print(f"\n{'=' * 60}")
        print("STARTING PARSERS VIA API")
        print(f"{'=' * 60}")
        print(f"Parsers dir: {parsers_dir}")
        print(f"Data dir: {Path(__file__).parent.parent / 'data'}")
        print(f"{'=' * 60}\n")

        results = []
        csv_files = []

        # Запускаем парсер квалификации
        print("Running qualifying_parser.py...")
        result_q = subprocess.run(
            [sys.executable, str(qualifying_parser), "--all"],
            cwd=str(parsers_dir),
            text=True,
            timeout=300,
            encoding='utf-8',
            errors='replace'
        )
        print(f"   Код возврата: {result_q.returncode}")
        print(f"   STDOUT: {result_q.stdout[:500] if result_q.stdout else 'empty'}")
        print(f"   STDERR: {result_q.stderr[:500] if result_q.stderr else 'empty'}")

        results.append({
            "parser": "qualifying_parser",
            "returncode": result_q.returncode,
            "stdout": result_q.stdout,
            "stderr": result_q.stderr
        })

        print("\nRunning lap_parser.py...")
        print(f"Команда: {sys.executable} {lap_parser} --all")
        print(f"Рабочая директория: {parsers_dir}")

        result_l = subprocess.run(
            [sys.executable, str(lap_parser), "--all"],
            cwd=str(parsers_dir),
            text=True,
            timeout=300,
            encoding='utf-8',
            errors='replace'
        )

        print(f"   Код возврата: {result_l.returncode}")
        print(f"   STDOUT:")
        print(result_l.stdout if result_l.stdout else "   (пусто)")
        if result_l.stderr:
            print(f"   STDERR:")
            print(result_l.stderr)

        results.append({
            "parser": "lap_parser",
            "returncode": result_l.returncode,
            "stdout": result_l.stdout,
            "stderr": result_l.stderr
        })

        # Запускаем парсер fastest laps
        print("\nRunning fastest_laps_parser.py...")
        result_f = subprocess.run(
            [sys.executable, str(fastest_laps_parser), "--all"],
            cwd=str(parsers_dir),
            text=True,
            timeout=300,
            encoding='utf-8',
            errors='replace'
        )
        print(f"   Код возврата: {result_f.returncode}")
        print(f"   STDOUT: {result_f.stdout[:500] if result_f.stdout else 'empty'}")
        print(f"   STDERR: {result_f.stderr[:500] if result_f.stderr else 'empty'}")

        results.append({
            "parser": "fastest_laps_parser",
            "returncode": result_f.returncode,
            "stdout": result_f.stdout,
            "stderr": result_f.stderr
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

        return {
            "status": "success" if csv_files else "warning",
            "message": f"Найдено CSV файлов: {len(csv_files)}",
            "csv_files": csv_files,
            "results": results
        }

    except subprocess.TimeoutExpired:
        raise HTTPException(status_code=408, detail="Превышено время ожидания")
    except Exception as e:
        print(f"Update error: {e}")
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/update-selected")
async def update_selected_data(request: dict):
    """Запускает парсеры только для выбранного года, этапа и сессии"""
    year = request.get('year')
    race_folder = request.get('race_folder')
    session_type = request.get('session_type')

    if not year or not race_folder or not session_type:
        raise HTTPException(status_code=400, detail="Не указаны год, этап и тип сессии")

    parsers_dir = Path(__file__).parent.parent / "fia_parser"
    data_dir = Path(__file__).parent.parent / "data"

    race_path = data_dir / year / race_folder
    if not race_path.exists():
        raise HTTPException(status_code=404, detail="Папка этапа не найдена")

    # Определяем подпапку сессии
    session_folder_map = {
        'race': 'race',
        'sprint': 'sprint',
        'qualifying': 'qualifying',
        'sprint_qualifying': 'sprint qualifying',
        'practice_1': 'practice_1',
        'practice_2': 'practice_2',
        'practice_3': 'practice_3',
    }
    session_folder = session_folder_map.get(session_type)
    if not session_folder:
        raise HTTPException(status_code=400, detail="Неизвестный тип сессии")

    session_path = race_path / session_folder
    if not session_path.exists():
        session_path.mkdir(parents=True, exist_ok=True)

    # Список парсеров с их аргументами
    parsers = [
        ("qualifying_parser.py", ["--year", year, "--race", race_folder, "--session", session_type]),
        ("lap_parser.py", ["--year", year, "--race", race_folder, "--session", session_type]),
        ("fastest_laps_parser.py", ["--year", year, "--race", race_folder, "--session", session_type]),
        ("drivers_championship_parser.py", ["--year", year, "--race", race_folder, "--session", session_type]),
        ("constructors_championship_parser.py", ["--year", year, "--race", race_folder, "--session", session_type]),
        ("best_sector_parser.py", ["--year", year, "--race", race_folder, "--session", session_type]),
        ("all_sector_parser.py", ["--year", year, "--race", race_folder, "--session", session_type]),
        ("result_parser.py", ["--year", year, "--race", race_folder, "--session", session_type]),
        ("lap_chart_parser.py", ["--year", year, "--race", race_folder, "--session", session_type]),
        ("history_chart_parser.py", ["--year", year, "--race", race_folder, "--session", session_type]),
        ("result_practice_parser.py", ["--year", year, "--race", race_folder, "--session", session_type]),
        ("max_speed_parser.py", ["--year", year, "--race", race_folder, "--session", session_type]),

    ]

    results = []
    for parser_name, args in parsers:
        parser_path = parsers_dir / parser_name
        if not parser_path.exists():
            results.append({"parser": parser_name, "status": "skipped", "reason": "файл не найден"})
            continue

        print(f"\nRunning {parser_name} for {year}/{race_folder}/{session_type}...")
        result = subprocess.run(
            [sys.executable, str(parser_path)] + args,
            cwd=str(parsers_dir),
            text=True,
            timeout=300,
            encoding='utf-8',
            errors='replace'
        )
        results.append({
            "parser": parser_name,
            "returncode": result.returncode,
            "stdout": result.stdout[-500:] if result.stdout else "",
            "stderr": result.stderr[-500:] if result.stderr else ""
        })

    # ✅ ВАЖНО: После парсинга перезагружаем данные для выбранной сессии
    load_data(year, race_folder, session_type)

    # Собираем список созданных/обновлённых CSV
    csv_files = []
    if session_path.exists():
        for csv_file in session_path.glob("*.csv"):
            csv_files.append(str(csv_file.relative_to(data_dir)))

    return {
        "status": "success",
        "message": f"Обработано {len(results)} парсеров",
        "csv_files": csv_files,
        "results": results
    }



@app.get("/api/fastest-laps/{race_key}")
async def get_fastest_laps(race_key: str, year: str = "2026", session: str = "race"):
    """Возвращает данные из race_fastest_laps.csv"""
    try:
        year_dir = DATA_DIR / year

        # Извлекаем номер этапа
        import re
        match = re.match(r'^(\d+)', race_key)
        if match:
            race_number = match.group(1)
            race_folder = None
            for folder in year_dir.iterdir():
                if folder.is_dir() and folder.name.startswith(race_number):
                    race_folder = folder
                    break
        else:
            for folder in year_dir.iterdir():
                if folder.is_dir() and race_key.lower() in folder.name.lower():
                    race_folder = folder
                    break

        if not race_folder:
            raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

        # Определяем папку для поиска в зависимости от типа сессии
        if session == 'sprint':
            search_folders = ['sprint']
        else:
            search_folders = ['race', 'sprint']

        for subdir in search_folders:
            csv_path = race_folder / subdir / "race_fastest_laps.csv"
            if csv_path.exists():
                df = pd.read_csv(csv_path, encoding='utf-8-sig')
                df = df.replace({pd.NA: None, float('nan'): None})
                return {"status": "success", "data": df.to_dict('records')}

        raise HTTPException(status_code=404, detail="Файл fastest laps не найден")
    except Exception as e:
        print(f"Ошибка: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/race-history/{race_key}")
async def get_race_history(race_key: str, year: str = "2026", session: str = "race"):
    """Возвращает сырые данные из history_chart.csv"""
    try:
        year_dir = DATA_DIR / year

        import re
        match = re.match(r'^(\d+)', race_key)
        if match:
            race_number = match.group(1)
            race_folder = None
            for folder in year_dir.iterdir():
                if folder.is_dir() and folder.name.startswith(race_number):
                    race_folder = folder
                    break
        else:
            for folder in year_dir.iterdir():
                if folder.is_dir() and race_key.lower() in folder.name.lower():
                    race_folder = folder
                    break

        if not race_folder:
            raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

        if session == 'sprint':
            search_folders = ['sprint']
        else:
            search_folders = ['race']

        for subdir in search_folders:
            csv_path = race_folder / subdir / "history_chart.csv"
            if not csv_path.exists():
                csv_path = race_folder / subdir / "race_history_chart.csv"

            if csv_path.exists():
                df = pd.read_csv(csv_path, encoding='utf-8-sig')

                # Просто возвращаем данные как есть
                df = df.replace({pd.NA: None, float('nan'): None})

                return {
                    "status": "success",
                    "data": df.to_dict('records')
                }

        raise HTTPException(status_code=404, detail="Файл history chart не найден")
    except Exception as e:
        print(f"Ошибка: {e}")
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/qualifying/{race_key}")
async def get_qualifying(race_key: str, year: str = "2026"):
    """Возвращает данные квалификации для стартовой сетки"""
    try:
        year_dir = DATA_DIR / year

        import re
        match = re.match(r'^(\d+)', race_key)
        if match:
            race_number = match.group(1)
            race_folder = None
            for folder in year_dir.iterdir():
                if folder.is_dir() and folder.name.startswith(race_number):
                    race_folder = folder
                    break
        else:
            for folder in year_dir.iterdir():
                if folder.is_dir() and race_key.lower() in folder.name.lower():
                    race_folder = folder
                    break

        if not race_folder:
            raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

        csv_path = race_folder / "qualifying" / "qualifying_classification.csv"
        if csv_path.exists():
            df = pd.read_csv(csv_path, encoding='utf-8-sig')
            df = df.replace({pd.NA: None, float('nan'): None})
            return {"status": "success", "data": df.to_dict('records')}

        raise HTTPException(status_code=404, detail="Файл квалификации не найден")
    except Exception as e:
        print(f"Ошибка: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/race-result/{race_key}")
async def get_race_result(race_key: str, year: str = "2026", session: str = "race"):
    """Возвращает данные из race_classification.csv"""
    try:
        year_dir = DATA_DIR / year

        import re
        match = re.match(r'^(\d+)', race_key)
        if match:
            race_number = match.group(1)
            race_folder = None
            for folder in year_dir.iterdir():
                if folder.is_dir() and folder.name.startswith(race_number):
                    race_folder = folder
                    break
        else:
            for folder in year_dir.iterdir():
                if folder.is_dir() and race_key.lower() in folder.name.lower():
                    race_folder = folder
                    break

        if not race_folder:
            return {"status": "error", "message": "Race not found", "data": []}

            # ✅ Добавляем поддержку практик
        if session == 'sprint':
            search_folders = ['sprint']
        elif session in ['practice_1', 'practice_2', 'practice_3']:
            search_folders = [session]
        else:
            search_folders = ['race']

        for subdir in search_folders:
            csv_path = race_folder / subdir / "race_classification.csv"
            if csv_path.exists():
                df = pd.read_csv(csv_path, encoding='utf-8-sig')
                df = df.replace({pd.NA: None, float('nan'): None})
                return {"status": "success", "data": df.to_dict('records')}

        # Если файл не найден, возвращаем пустой массив, а не ошибку
        return {"status": "success", "data": []}

    except Exception as e:
        print(f"Ошибка: {e}")
        return {"status": "error", "message": str(e), "data": []}


@app.post("/api/parse-fast-result")
async def parse_fast_result(request: dict):
    """Запускает парсинг быстрых результатов из test.png"""
    try:
        year = request.get('year')
        race_folder = request.get('race_folder')
        session_type = request.get('session_type')

        if not year or not race_folder or not session_type:
            raise HTTPException(status_code=400, detail="Не указаны год, этап и тип сессии")

        # Путь к test.png
        image_path = DATA_DIR / year / race_folder / session_type / "test.png"

        if not image_path.exists():
            raise HTTPException(status_code=404, detail=f"test.png не найден: {image_path}")

        # ✅ ИСПРАВЛЕННЫЙ ПУТЬ К ПАРСЕРУ
        # Парсер лежит в backend/fia_parser/, а не в backend/app/fia_parser/
        parser_path = Path(__file__).parent.parent / "fia_parser" / "fast_result_parser.py"

        print(f"🔍 Путь к парсеру: {parser_path}")
        print(f"Файл существует: {parser_path.exists()}")

        if not parser_path.exists():
            raise HTTPException(status_code=404, detail=f"Парсер не найден: {parser_path}")
        python_path = r"C:\Users\user\AppData\Local\Programs\Python\Python310\python.exe"
        print(f"Бэкенд использует Python: {sys.executable}")

        # Запускаем парсер
        result = subprocess.run(
            [sys.executable, str(parser_path), "--path", str(image_path)],
            text=True,
            timeout=300
        )

        print(f"📤 STDOUT: {result.stdout}")
        print(f"⚠️ STDERR: {result.stderr}")

        if result.returncode == 0:
            output_file = image_path.parent / "fast_result.xlsx"
            return {
                "status": "success",
                "message": "Результаты успешно распознаны",
                "output": str(output_file)
            }
        else:
            return {
                "status": "error",
                "message": result.stderr or "Ошибка распознавания"
            }

    except subprocess.TimeoutExpired:
        raise HTTPException(status_code=408, detail="Превышено время ожидания")
    except Exception as e:
        print(f"Ошибка: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/fast-result/{race_key}")
async def get_fast_result(race_key: str, year: str = "2026", session: str = "race"):
    """Возвращает данные из fast_result.xlsx"""
    try:
        year_dir = DATA_DIR / year

        import re
        match = re.match(r'^(\d+)', race_key)
        if match:
            race_number = match.group(1)
            race_folder = None
            for folder in year_dir.iterdir():
                if folder.is_dir() and folder.name.startswith(race_number):
                    race_folder = folder
                    break
        else:
            for folder in year_dir.iterdir():
                if folder.is_dir() and race_key.lower() in folder.name.lower():
                    race_folder = folder
                    break

        if not race_folder:
            raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

        if session == 'sprint':
            search_folders = ['sprint']
        else:
            search_folders = ['race']

        for subdir in search_folders:
            csv_path = race_folder / subdir / "fast_result.csv"
            if csv_path.exists():
                df = pd.read_csv(csv_path, encoding='utf-8-sig')

                # 🔧 Если DataFrame пустой, но есть колонки - преобразуем колонки в строки данных
                if len(df) == 0 and len(df.columns) > 0:
                    # Преобразуем колонки в список гонщиков
                    drivers = df.columns.tolist()
                    df = pd.DataFrame({
                        'Pos': [str(i + 1) for i in range(len(drivers))],
                        'Driver': drivers
                    })

                df = df.replace({pd.NA: None, float('nan'): None})
                return {"status": "success", "data": df.to_dict('records')}

        return {"status": "success", "data": []}
    except Exception as e:
        print(f"Ошибка: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/upload-driver-photo")
async def upload_driver_photo(
        driverCode: str = Form(...),
        photo: UploadFile = File(...)
):
    """Загружает фото гонщика в public/photos/"""
    try:
        # Путь к папке с фото
        photos_dir = Path(__file__).parent.parent.parent / "frontend" / "public" / "photos"
        photos_dir.mkdir(parents=True, exist_ok=True)

        # Определяем расширение файла
        ext = photo.filename.split('.')[-1].lower()
        if ext not in ['png', 'jpg', 'jpeg', 'webp']:
            raise HTTPException(status_code=400, detail="Неподдерживаемый формат")

        # Сохраняем файл
        filename = f"{driverCode.lower()}.{ext}"
        file_path = photos_dir / filename

        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(photo.file, buffer)

        # Также сохраняем копию как png для единообразия (опционально)
        if ext != 'png':
            from PIL import Image
            img = Image.open(file_path)
            png_path = photos_dir / f"{driverCode.lower()}.png"
            img.save(png_path, 'PNG')

        return {"status": "success", "message": f"Фото для {driverCode} загружено"}

    except Exception as e:
        print(f"Ошибка: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/drivers-championship/{race_key}")
async def get_drivers_championship(race_key: str, year: str = "2026", session: str = "race"):
    """Возвращает данные чемпионата гонщиков из drivers_championship.csv"""
    try:
        year_dir = DATA_DIR / year

        import re
        match = re.match(r'^(\d+)', race_key)
        if match:
            race_number = match.group(1)
            race_folder = None
            for folder in year_dir.iterdir():
                if folder.is_dir() and folder.name.startswith(race_number):
                    race_folder = folder
                    break
        else:
            for folder in year_dir.iterdir():
                if folder.is_dir() and race_key.lower() in folder.name.lower():
                    race_folder = folder
                    break

        if not race_folder:
            raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

        # Определяем папку в зависимости от типа сессии
        if session == 'sprint':
            session_folder = 'sprint'
        else:
            session_folder = 'race'

        csv_path = race_folder / session_folder / "drivers_championship.csv"

        if not csv_path.exists():
            # Пробуем найти в другой папке
            alt_path = race_folder / "race" / "drivers_championship.csv"
            if alt_path.exists():
                csv_path = alt_path
            else:
                print(f"CSV not found: {csv_path}")
                return {"status": "error", "message": "Файл чемпионата не найден", "data": []}

        df = pd.read_csv(csv_path, encoding='utf-8-sig', sep=';')

        # Заменяем пустые значения на None для JSON
        df = df.replace({pd.NA: None, float('nan'): None})
        df = df.where(pd.notna(df), None)

        # Преобразуем в список словарей
        data = df.to_dict('records')

        return {"status": "success", "data": data}

    except Exception as e:
        print(f"Ошибка загрузки чемпионата: {e}")
        traceback.print_exc()
        return {"status": "error", "message": str(e), "data": []}


@app.get("/api/constructors-championship/{race_key}")
async def get_constructors_championship(race_key: str, year: str = "2026", session: str = "race"):
    """Возвращает данные чемпионата конструкторов из constructors_championship.csv"""
    try:
        year_dir = DATA_DIR / year

        import re
        match = re.match(r'^(\d+)', race_key)
        if match:
            race_number = match.group(1)
            race_folder = None
            for folder in year_dir.iterdir():
                if folder.is_dir() and folder.name.startswith(race_number):
                    race_folder = folder
                    break
        else:
            for folder in year_dir.iterdir():
                if folder.is_dir() and race_key.lower() in folder.name.lower():
                    race_folder = folder
                    break

        if not race_folder:
            raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

        # Определяем папку в зависимости от типа сессии
        if session == 'sprint':
            session_folder = 'sprint'
        else:
            session_folder = 'race'

        csv_path = race_folder / session_folder / "constructors_championship.csv"

        if not csv_path.exists():
            # Пробуем найти в другой папке
            alt_path = race_folder / "race" / "constructors_championship.csv"
            if alt_path.exists():
                csv_path = alt_path
            else:
                print(f"CSV not found: {csv_path}")
                return {"status": "error", "message": "Файл чемпионата конструкторов не найден", "data": []}

        df = pd.read_csv(csv_path, encoding='utf-8-sig', sep=',')

        # Заменяем пустые значения на None для JSON
        df = df.replace({pd.NA: None, float('nan'): None})
        df = df.where(pd.notna(df), None)

        # Преобразуем в список словарей
        data = df.to_dict('records')

        return {"status": "success", "data": data}

    except Exception as e:
        print(f"Ошибка загрузки чемпионата конструкторов: {e}")
        traceback.print_exc()
        return {"status": "error", "message": str(e), "data": []}


@app.get("/api/lap-chart/{race_key}")
async def get_lap_chart(race_key: str, year: str = "2026", session: str = "race"):
    """Возвращает данные из lapchart.csv"""
    try:
        year_dir = DATA_DIR / year

        import re
        match = re.match(r'^(\d+)', race_key)
        if match:
            race_number = match.group(1)
            race_folder = None
            for folder in year_dir.iterdir():
                if folder.is_dir() and folder.name.startswith(race_number):
                    race_folder = folder
                    break
        else:
            for folder in year_dir.iterdir():
                if folder.is_dir() and race_key.lower() in folder.name.lower():
                    race_folder = folder
                    break

        if not race_folder:
            raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

        # Определяем папку в зависимости от типа сессии
        if session == 'sprint':
            session_folder = 'sprint'
        else:
            session_folder = 'race'

        csv_path = race_folder / session_folder / "lapchart.csv"

        if not csv_path.exists():
            # Пробуем найти в другой папке
            alt_path = race_folder / "race" / "lapchart.csv"
            if alt_path.exists():
                csv_path = alt_path
            else:
                print(f"CSV not found: {csv_path}")
                return {"status": "error", "message": "Файл lap chart не найден", "data": []}

        df = pd.read_csv(csv_path, encoding='utf-8-sig')

        # Преобразуем все колонки (кроме Lap) в целые числа
        for col in df.columns:
            if col != 'Lap':
                # Преобразуем в строку, удаляем .0, преобразуем обратно
                df[col] = df[col].apply(lambda x: str(int(float(x))) if x and pd.notna(x) and str(x) != '' else '')

        # Заменяем пустые значения на None для JSON
        df = df.replace({pd.NA: None, float('nan'): None})
        df = df.where(pd.notna(df), None)

        # Преобразуем в список словарей
        data = df.to_dict('records')

        return {"status": "success", "data": data}

    except Exception as e:
        print(f"Ошибка загрузки lap chart: {e}")
        traceback.print_exc()
        return {"status": "error", "message": str(e), "data": []}

@app.get("/api/best-sectors/{race_key}")
async def get_best_sectors(race_key: str, year: str = "2026", session: str = "race"):
    """Возвращает данные из best_sector_times.csv"""
    try:
        year_dir = DATA_DIR / year

        import re
        match = re.match(r'^(\d+)', race_key)
        if match:
            race_number = match.group(1)
            race_folder = None
            for folder in year_dir.iterdir():
                if folder.is_dir() and folder.name.startswith(race_number):
                    race_folder = folder
                    break
        else:
            for folder in year_dir.iterdir():
                if folder.is_dir() and race_key.lower() in folder.name.lower():
                    race_folder = folder
                    break

        if not race_folder:
            raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

        # Определяем папку в зависимости от типа сессии
        session_folder_map = {
            'race': 'race',
            'sprint': 'sprint',
            'qualifying': 'qualifying',
            'sprint_qualifying': 'sprint qualifying',
            'practice_1': 'practice_1',
            'practice_2': 'practice_2',
            'practice_3': 'practice_3',
        }
        session_folder = session_folder_map.get(session, 'race')

        csv_path = race_folder / session_folder / "best_sector_times.csv"

        if not csv_path.exists():
            print(f"CSV not found: {csv_path}")
            return {"status": "error", "message": "Файл best sector times не найден", "data": []}

        df = pd.read_csv(csv_path, encoding='utf-8-sig')
        df = df.replace({pd.NA: None, float('nan'): None})
        data = df.to_dict('records')

        return {"status": "success", "data": data}

    except Exception as e:
        print(f"Ошибка загрузки best sectors: {e}")
        traceback.print_exc()
        return {"status": "error", "message": str(e), "data": []}


@app.get("/api/sector-analysis/{race_key}")
async def get_sector_analysis(race_key: str, year: str = "2026", session: str = "race"):
    """Возвращает данные из sector_analysis.csv"""
    try:
        year_dir = DATA_DIR / year
        # Поиск папки гонки по race_key
        import re
        match = re.match(r'^(\d+)', race_key)
        if match:
            race_number = match.group(1)
            race_folder = None
            for folder in year_dir.iterdir():
                if folder.is_dir() and folder.name.startswith(race_number):
                    race_folder = folder
                    break
        else:
            for folder in year_dir.iterdir():
                if folder.is_dir() and race_key.lower() in folder.name.lower():
                    race_folder = folder
                    break
        if not race_folder:
            raise HTTPException(status_code=404, detail="Race not found")

        # Определяем папку сессии (добавляем практики)
        session_folder_map = {
            'race': 'race',
            'sprint': 'sprint',
            'qualifying': 'qualifying',
            'sprint_qualifying': 'sprint qualifying',
            'practice_1': 'practice_1',
            'practice_2': 'practice_2',
            'practice_3': 'practice_3',
        }
        session_folder = session_folder_map.get(session, 'race')
        csv_path = race_folder / session_folder / "sector_analysis.csv"

        if not csv_path.exists():
            return {"status": "error", "message": "CSV not found", "data": []}

        df = pd.read_csv(csv_path, encoding='utf-8-sig')
        df = df.fillna('')
        return {"status": "success", "data": df.to_dict('records')}
    except Exception as e:
        print(f"Error: {e}")
        return {"status": "error", "message": str(e), "data": []}

@app.get("/api/practice-data/{race_key}")
async def get_practice_data(race_key: str, year: str = "2026", practice: str = "practice_1"):
    """Возвращает данные практики"""
    try:
        year_dir = DATA_DIR / year

        import re
        match = re.match(r'^(\d+)', race_key)
        if match:
            race_number = match.group(1)
            race_folder = None
            for folder in year_dir.iterdir():
                if folder.is_dir() and folder.name.startswith(race_number):
                    race_folder = folder
                    break
        else:
            for folder in year_dir.iterdir():
                if folder.is_dir() and race_key.lower() in folder.name.lower():
                    race_folder = folder
                    break

        if not race_folder:
            raise HTTPException(status_code=404, detail="Race not found")

        csv_path = race_folder / practice / "race_lap_analysis.csv"
        if not csv_path.exists():
            return {"status": "error", "message": "Practice data not found", "data": []}

        df = pd.read_csv(csv_path, encoding='utf-8-sig')
        df = df.replace({pd.NA: None, float('nan'): None})
        return {"status": "success", "data": df.to_dict('records')}
    except Exception as e:
        print(f"Error: {e}")
        return {"status": "error", "message": str(e), "data": []}

@app.get("/api/max-speeds/{race_key}")
async def get_max_speeds(race_key: str, year: str = "2026", session: str = "race"):
    """Возвращает данные из max_speeds.csv"""
    try:
        year_dir = DATA_DIR / year

        import re
        match = re.match(r'^(\d+)', race_key)
        if match:
            race_number = match.group(1)
            race_folder = None
            for folder in year_dir.iterdir():
                if folder.is_dir() and folder.name.startswith(race_number):
                    race_folder = folder
                    break
        else:
            for folder in year_dir.iterdir():
                if folder.is_dir() and race_key.lower() in folder.name.lower():
                    race_folder = folder
                    break

        if not race_folder:
            raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

        # Определяем папку в зависимости от типа сессии
        session_folder_map = {
            'race': 'race',
            'sprint': 'sprint',
            'qualifying': 'qualifying',
            'sprint_qualifying': 'sprint qualifying',
            'practice_1': 'practice_1',
            'practice_2': 'practice_2',
            'practice_3': 'practice_3',
        }
        session_folder = session_folder_map.get(session, 'race')

        csv_path = race_folder / session_folder / "max_speeds.csv"

        if not csv_path.exists():
            print(f"CSV not found: {csv_path}")
            return {"status": "error", "message": "Файл max_speeds не найден", "data": []}

        df = pd.read_csv(csv_path, encoding='utf-8-sig')
        df = df.replace({pd.NA: None, float('nan'): None})
        data = df.to_dict('records')

        return {"status": "success", "data": data}

    except Exception as e:
        print(f"Ошибка загрузки max speeds: {e}")
        traceback.print_exc()
        return {"status": "error", "message": str(e), "data": []}