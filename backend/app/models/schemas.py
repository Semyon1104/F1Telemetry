from pydantic import BaseModel
from typing import List, Optional, Dict

class DriverInfo(BaseModel):
    name: str
    best_lap: Optional[int] = None
    best_time: Optional[float] = None

class RaceData(BaseModel):
    laps: List[int]
    drivers: List[str]
    lap_times: Dict[str, List[float]]  # driver_name: [times]

class PlotRequest(BaseModel):
    selected_drivers: List[str]