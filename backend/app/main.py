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
                "name": f"{race_folder.replace('-', ' ')} - Гонка"
            }
            print(f"Loaded race: {len(current_processor.laps)} laps, {len(current_processor.drivers)} drivers")



        elif session_type == "qualifying":

            file_path = race_dir / "qualifying" / "qualifying_classification.csv"

            if not file_path.exists():
                raise FileNotFoundError(f"Файл квалификации не найден: {file_path}")

            current_file_info = {

                "year": year,

                "race_folder": race_folder,

                "session_type": "qualifying",

                "name": f"{race_folder.replace('-', ' ')} - Квалификация"

            }

            # Загружаем данные квалификации для отображения

            df = pd.read_csv(file_path, encoding='utf-8-sig')

            # Заменяем NaN на None для корректной JSON сериализации

            df = df.replace({pd.NA: None, float('nan'): None})

            df = df.where(pd.notna(df), None)

            current_processor = None

            current_file_info["qualifying_data"] = df.to_dict('records')

            print(f"Loaded qualifying: {len(df)} rows")


        elif session_type == "sprint":

            file_path = race_dir / "sprint" / "race_lap_analysis.csv"
            if not file_path.exists():
                raise FileNotFoundError(f"Файл спринта не найден: {file_path}")

            current_processor = DataProcessor(str(file_path))
            current_file_info = {
                "year": year,
                "race_folder": race_folder,
                "session_type": "sprint",
                "name": f"{race_folder.replace('-', ' ')} - Спринт"
            }
            print(f"Loaded sprint: {len(current_processor.laps)} laps, {len(current_processor.drivers)} drivers")



        elif session_type == "sprint_qualifying":

            file_path = race_dir / "sprint qualifying" / "qualifying_classification.csv"

            if not file_path.exists():
                raise FileNotFoundError(f"Файл спринт-квалификации не найден: {file_path}")

            current_file_info = {

                "year": year,

                "race_folder": race_folder,

                "session_type": "sprint_qualifying",

                "name": f"{race_folder.replace('-', ' ')} - Спринт-квалификация"

            }

            df = pd.read_csv(file_path, encoding='utf-8-sig')

            # Заменяем NaN на None для корректной JSON сериализации

            df = df.replace({pd.NA: None, float('nan'): None})

            df = df.where(pd.notna(df), None)

            current_processor = None

            current_file_info["qualifying_data"] = df.to_dict('records')

            print(f"Loaded sprint qualifying: {len(df)} rows")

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
        fastest_laps_parser = parsers_dir / "fastest_laps_parser.py"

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
            capture_output=True,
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
            capture_output=True,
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
            capture_output=True,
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
            raise HTTPException(status_code=404, detail=f"Гонка не найдена: {race_key}")

        if session == 'sprint':
            search_folders = ['sprint']
        else:
            search_folders = ['race']

        for subdir in search_folders:
            csv_path = race_folder / subdir / "race_classification.csv"
            if csv_path.exists():
                df = pd.read_csv(csv_path, encoding='utf-8-sig')
                df = df.replace({pd.NA: None, float('nan'): None})
                return {"status": "success", "data": df.to_dict('records')}

        raise HTTPException(status_code=404, detail="Файл результатов не найден")
    except Exception as e:
        print(f"Ошибка: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# backend/main.py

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
            capture_output=True,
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

