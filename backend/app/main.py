from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
import traceback
from app.services.data_processor import DataProcessor
from app.models.schemas import PlotRequest
import os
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

# Путь к файлу с данными
DATA_FILE = Path(__file__).parent.parent / "data" / "темп.csv"

# Глобальная переменная для процессора данных
processor = None


def load_data():
    """Функция для загрузки данных"""
    global processor
    try:
        if DATA_FILE.exists():
            print(f"Файл найден: {DATA_FILE}")
            processor = DataProcessor(str(DATA_FILE))
            print(f"✅ Данные загружены: {len(processor.laps)} кругов, {len(processor.drivers)} гонщиков")
            return True
        else:
            print(f"❌ Файл не найден: {DATA_FILE}")
            return False
    except Exception as e:
        print(f"❌ Ошибка загрузки данных: {e}")
        traceback.print_exc()
        return False


# Загружаем данные при старте
load_data()


@app.get("/")
async def root():
    return {"message": "Racing Telemetry API", "status": "running"}


@app.get("/api/drivers")
async def get_drivers():
    """Получить список всех гонщиков с их лучшими кругами"""
    if processor is None:
        raise HTTPException(status_code=500, detail="Данные не загружены")

    drivers_info = processor.get_drivers_info()
    return {"drivers": drivers_info}


@app.get("/api/race-data")
async def get_race_data():
    """Получить все данные гонки"""
    if processor is None:
        raise HTTPException(status_code=500, detail="Данные не загружены")

    return processor.get_race_data()


@app.post("/api/plot-data")
async def get_plot_data(request: PlotRequest):
    """Получить данные для построения графика по выбранным гонщикам"""
    if processor is None:
        raise HTTPException(status_code=500, detail="Данные не загружены")

    if not request.selected_drivers:
        raise HTTPException(status_code=400, detail="Не выбраны гонщики")

    data = processor.get_selected_drivers_data(request.selected_drivers)
    return data


@app.post("/api/reload")
async def reload_data():
    """Эндпоинт для перезагрузки данных"""
    global processor
    try:
        success = load_data()
        if success:
            return {"message": "Данные успешно перезагружены", "status": "success"}
        else:
            raise HTTPException(status_code=500, detail="Ошибка перезагрузки данных")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка: {str(e)}")