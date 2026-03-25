import pandas as pd
import os
from typing import List, Dict, Tuple, Any
import math


def time_to_seconds(time_str: str) -> float:
    """Преобразование времени в секунды"""
    try:
        time_str = str(time_str).strip()
        if pd.isna(time_str) or time_str == '' or time_str == 'nan' or time_str == 'None':
            return None

        # Формат: 1.40.137 (минуты.секунды.миллисекунды)
        if '.' in time_str:
            parts = time_str.split('.')
            if len(parts) == 3:  # формат м.сс.мс
                minutes = int(parts[0])
                seconds = int(parts[1])
                milliseconds = int(parts[2])
                return minutes * 60 + seconds + milliseconds / 1000
            elif len(parts) == 2:  # формат сс.мс
                return float(time_str)
        elif ':' in time_str:
            minutes, seconds = time_str.split(':')
            return int(minutes) * 60 + float(seconds)
        else:
            return float(time_str)
    except Exception as e:
        return None


def clean_nan(data):
    """Рекурсивно заменяет NaN на None для JSON сериализации"""
    if isinstance(data, dict):
        return {key: clean_nan(value) for key, value in data.items()}
    elif isinstance(data, list):
        return [clean_nan(item) for item in data]
    elif isinstance(data, float) and math.isnan(data):
        return None
    elif isinstance(data, pd._libs.missing.NAType):
        return None
    else:
        return data


class DataProcessor:
    def __init__(self, file_path: str):
        self.file_path = file_path
        self.df = None
        self.drivers = []
        self.laps = []
        self.lap_times = {}
        self.load_data()

    def load_data(self):
        """Загрузка и обработка данных"""
        try:
            # Чтение файла
            df = pd.read_csv(self.file_path, sep=';', header=None, encoding='utf-8-sig')

            print(f"Прочитано строк: {len(df)}, колонок: {len(df.columns)}")

            # Имена гонщиков
            self.drivers = df.iloc[0, 1:].tolist()
            print(f"Гонщики: {self.drivers}")

            # Сбор данных
            laps = []
            times_data = {driver: [] for driver in self.drivers}

            for row_idx in range(1, len(df)):
                # Номер круга
                lap_num = df.iloc[row_idx, 0]
                if pd.notna(lap_num):
                    try:
                        lap_num = int(float(lap_num))
                        laps.append(lap_num)
                    except:
                        continue

                    # Времена для каждого гонщика
                    for col_idx, driver in enumerate(self.drivers):
                        time_val = df.iloc[row_idx, col_idx + 1]
                        seconds = time_to_seconds(time_val)
                        times_data[driver].append(seconds)

            self.laps = laps
            self.lap_times = times_data

            print(f"Загружено кругов: {len(self.laps)}")
            print(f"Первый круг: {self.laps[0] if self.laps else 'нет'}")
            print(f"Последний круг: {self.laps[-1] if self.laps else 'нет'}")

        except Exception as e:
            print(f"Ошибка загрузки данных: {str(e)}")
            import traceback
            traceback.print_exc()
            raise Exception(f"Ошибка загрузки данных: {str(e)}")

    def get_race_data(self) -> Dict:
        """Получить все данные"""
        return clean_nan({
            "laps": self.laps,
            "drivers": self.drivers,
            "lap_times": self.lap_times
        })

    def get_drivers_info(self) -> List[Dict]:
        """Получить информацию о гонщиках"""
        drivers_info = []
        for driver in self.drivers:
            times = [t for t in self.lap_times[driver] if t is not None]
            if times:
                best_time = min(times)
                best_lap_index = self.lap_times[driver].index(best_time)
                best_lap = self.laps[best_lap_index] if best_lap_index < len(self.laps) else None
                drivers_info.append({
                    "name": driver,
                    "best_lap": best_lap,
                    "best_time": best_time
                })
            else:
                drivers_info.append({
                    "name": driver,
                    "best_lap": None,
                    "best_time": None
                })
        result = [d for d in drivers_info if d["best_time"] is not None]
        result.sort(key=lambda x: x["best_time"])
        return clean_nan(result)

    def get_selected_drivers_data(self, selected_drivers: List[str]) -> Dict:
        """Получить данные для выбранных гонщиков"""
        result = {"laps": self.laps}
        for driver in selected_drivers:
            if driver in self.lap_times:
                result[driver] = self.lap_times[driver]
            else:
                print(f"Предупреждение: гонщик {driver} не найден")
        return clean_nan(result)