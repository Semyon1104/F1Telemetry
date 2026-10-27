from __future__ import annotations

import logging
import math
from pathlib import Path
from typing import Any

import pandas as pd

logger = logging.getLogger(__name__)


def time_to_seconds(value: object) -> float | None:
    """Преобразует время круга в секунды."""
    if value is None:
        return None

    text = str(value).strip()
    if text in {"", "nan", "None", "NaT", "<NA>"}:
        return None

    try:
        if ":" in text:
            minutes, seconds = text.split(":", maxsplit=1)
            return int(minutes) * 60 + float(seconds)

        parts = text.split(".")
        if len(parts) == 3:
            minutes = int(parts[0])
            seconds = int(parts[1])
            milliseconds = int(parts[2])
            return minutes * 60 + seconds + milliseconds / 1000
        return float(text)
    except (TypeError, ValueError):
        return None


def clean_nan(value: Any) -> Any:
    """Рекурсивно заменяет NaN/NA на None для JSON-сериализации."""
    if isinstance(value, dict):
        return {key: clean_nan(item) for key, item in value.items()}
    if isinstance(value, list):
        return [clean_nan(item) for item in value]
    if isinstance(value, tuple):
        return tuple(clean_nan(item) for item in value)
    if isinstance(value, float) and math.isnan(value):
        return None
    if value is pd.NA or value is pd.NaT:
        return None
    return value


class DataProcessor:
    def __init__(self, file_path: str | Path) -> None:
        self.file_path = Path(file_path)
        self.drivers: list[str] = []
        self.laps: list[int] = []
        self.lap_times: dict[str, list[float | None]] = {}
        self._load_data()

    def _load_data(self) -> None:
        dataframe = pd.read_csv(
            self.file_path,
            sep=";",
            header=None,
            encoding="utf-8-sig",
        )
        if dataframe.empty:
            raise ValueError(f"Файл телеметрии пуст: {self.file_path}")

        self.drivers = [
            str(driver).strip()
            for driver in dataframe.iloc[0, 1:].tolist()
            if not pd.isna(driver)
        ]
        times_data: dict[str, list[float | None]] = {
            driver: [] for driver in self.drivers
        }
        laps: list[int] = []

        for row_index in range(1, len(dataframe)):
            lap_value = dataframe.iloc[row_index, 0]
            if pd.isna(lap_value):
                continue
            try:
                lap_number = int(float(lap_value))
            except (TypeError, ValueError):
                continue

            laps.append(lap_number)
            for column_index, driver in enumerate(self.drivers):
                value_index = column_index + 1
                if value_index >= len(dataframe.columns):
                    times_data[driver].append(None)
                    continue
                times_data[driver].append(
                    time_to_seconds(dataframe.iloc[row_index, value_index])
                )

        self.laps = laps
        self.lap_times = times_data
        logger.info(
            "Loaded telemetry: %s drivers, %s laps (%s)",
            len(self.drivers),
            len(self.laps),
            self.file_path.name,
        )

    def get_race_data(self) -> dict[str, object]:
        return clean_nan(
            {
                "laps": self.laps,
                "drivers": self.drivers,
                "lap_times": self.lap_times,
            }
        )

    def get_drivers_info(self) -> list[dict[str, object]]:
        drivers_info: list[dict[str, object]] = []
        for driver in self.drivers:
            times = [time for time in self.lap_times[driver] if time is not None]
            if not times:
                drivers_info.append({"name": driver, "best_lap": None, "best_time": None})
                continue

            best_time = min(times)
            best_lap_index = self.lap_times[driver].index(best_time)
            best_lap = self.laps[best_lap_index] if best_lap_index < len(self.laps) else None
            drivers_info.append(
                {"name": driver, "best_lap": best_lap, "best_time": best_time}
            )

        result = [driver for driver in drivers_info if driver["best_time"] is not None]
        result.sort(key=lambda driver: float(driver["best_time"]))
        return clean_nan(result)

    def get_selected_drivers_data(self, selected_drivers: list[str]) -> dict[str, object]:
        result: dict[str, object] = {"laps": self.laps}
        for driver in selected_drivers:
            if driver in self.lap_times:
                result[driver] = self.lap_times[driver]
            else:
                logger.warning("Unknown driver requested: %s", driver)
        return clean_nan(result)
