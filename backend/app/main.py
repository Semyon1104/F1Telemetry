from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
import traceback
from app.services.data_processor import DataProcessor
from app.models.schemas import PlotRequest
import os

# Создаем экземпляр приложения
app = FastAPI(title="Racing Telemetry API", version="1.0.0")

# Настройка CORS для React
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Путь к папке с данными
DATA_DIR = Path(__file__).parent.parent / "data"

# Глобальная переменная для текущего процессора данных
current_processor = None
current_file = None


def load_data(filename: str):
    """Загружает данные из указанного файла"""
    global current_processor, current_file
    try:
        file_path = DATA_DIR / filename
        if not file_path.exists():
            raise FileNotFoundError(f"Файл {filename} не найден")

        print(f"📁 Загрузка файла: {file_path}")
        current_processor = DataProcessor(str(file_path))
        current_file = filename
        print(f"✅ Данные загружены: {len(current_processor.laps)} кругов, {len(current_processor.drivers)} гонщиков")
        return True
    except Exception as e:
        print(f"❌ Ошибка загрузки данных: {e}")
        current_processor = None
        current_file = None
        return False


def get_available_files():
    """Возвращает список доступных CSV файлов"""
    files = []
    for file in DATA_DIR.glob("*.csv"):
        # Имя файла без расширения, красивое название
        name = file.stem
        # Можно преобразовать имя для отображения
        display_name = name.replace('_', ' ').replace('темп', 'Гран-при').title()
        files.append({
            "filename": file.name,
            "name": display_name,
            "path": str(file)
        })
    return sorted(files, key=lambda x: x['filename'])


# Загружаем первый доступный файл при старте
available_files = get_available_files()
if available_files:
    load_data(available_files[0]['filename'])


@app.get("/")
async def root():
    return {"message": "Racing Telemetry API", "status": "running"}


@app.get("/api/files")
async def get_files():
    """Получить список доступных CSV файлов"""
    files = get_available_files()
    return {"files": files, "current": current_file}


@app.post("/api/load/{filename}")
async def load_file(filename: str):
    """Загрузить указанный файл"""
    success = load_data(filename)
    if success:
        return {"status": "success", "message": f"Загружен файл {filename}", "current": current_file}
    else:
        raise HTTPException(status_code=404, detail=f"Файл {filename} не найден или не может быть загружен")


@app.get("/api/drivers")
async def get_drivers():
    """Получить список всех гонщиков с их лучшими кругами"""
    if current_processor is None:
        raise HTTPException(status_code=500, detail="Данные не загружены")

    drivers_info = current_processor.get_drivers_info()
    return {"drivers": drivers_info}


@app.get("/api/race-data")
async def get_race_data():
    """Получить все данные гонки"""
    if current_processor is None:
        raise HTTPException(status_code=500, detail="Данные не загружены")

    return current_processor.get_race_data()


@app.post("/api/plot-data")
async def get_plot_data(request: PlotRequest):
    """Получить данные для построения графика по выбранным гонщикам"""
    if current_processor is None:
        raise HTTPException(status_code=500, detail="Данные не загружены")

    if not request.selected_drivers:
        raise HTTPException(status_code=400, detail="Не выбраны гонщики")

    data = current_processor.get_selected_drivers_data(request.selected_drivers)
    return data


@app.post("/api/reload")
async def reload_data():
    """Перезагрузить текущий файл"""
    if current_file:
        success = load_data(current_file)
        if success:
            return {"message": "Данные успешно перезагружены", "status": "success"}
    return {"message": "Ошибка перезагрузки данных", "status": "error"}, 500