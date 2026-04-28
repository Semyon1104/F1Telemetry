import fastf1
import pandas as pd
from pathlib import Path
import warnings

warnings.filterwarnings('ignore')

# Создаем папку для кэша
cache_dir = Path(__file__).parent / "fastf1_cache"
cache_dir.mkdir(exist_ok=True)

# Включаем кэширование
fastf1.Cache.enable_cache(str(cache_dir))

year = 2026
round_number = 2  # Chinese Grand Prix
session_type = 'Q'  # Qualifying

print(f"Загрузка данных {year}, этап {round_number}, {session_type}...")

try:
    session = fastf1.get_session(year, round_number, session_type)

    # Загружаем все доступные данные
    session.load(telemetry=True, laps=True, messages=True)

    print(f"✅ Сессия загружена успешно!")
    print(f"   Гонщиков: {len(session.drivers)}")

    # Проверяем, загружены ли круги
    if session.laps is not None and len(session.laps) > 0:
        print(f"   Кругов: {len(session.laps)}")

        # Создаем папку для сохранения
        data_dir = Path(__file__).parent / "fastf1_data" / str(year) / "chinese"
        data_dir.mkdir(parents=True, exist_ok=True)

        # Сохраняем данные о кругах
        session.laps.to_csv(data_dir / "laps.csv")
        print(f"   Сохранено: {data_dir / 'laps.csv'}")

        # Сохраняем результаты
        if session.results is not None:
            session.results.to_csv(data_dir / "results.csv")
            print(f"   Сохранено: {data_dir / 'results.csv'}")

        # Сохраняем телеметрию лучших кругов
        for driver in session.drivers:
            driver_laps = session.laps.pick_driver(driver)
            if len(driver_laps) == 0:
                continue

            best_lap = driver_laps.pick_fastest()
            if best_lap is None:
                continue

            try:
                telemetry = best_lap.get_telemetry()
                if len(telemetry) > 0:
                    driver_name = session.get_driver(driver)['Abbreviation']
                    telemetry.to_csv(data_dir / f"telemetry_{driver_name}.csv", index=False)
                    print(f"   Телеметрия {driver_name}: {len(telemetry)} точек")
            except:
                pass
    else:
        print("   ⚠️ Круги не загружены (возможно, данные еще не полностью доступны)")

except Exception as e:
    print(f"❌ Ошибка: {e}")
    import traceback

    traceback.print_exc()