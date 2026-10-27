from typing import Literal

from pydantic import BaseModel, Field, model_validator


class PlotRequest(BaseModel):
    selected_drivers: list[str] = Field(default_factory=list)


class LoadSessionRequest(BaseModel):
    year: str = Field(min_length=1)
    race_folder: str = Field(min_length=1)
    session_type: str = Field(min_length=1)


class UpdateSessionRequest(LoadSessionRequest):
    pass


class ParseFastResultRequest(LoadSessionRequest):
    pass


class RaceControlInterval(BaseModel):
    type: Literal["SC", "VSC"]
    start_lap: int = Field(gt=0)
    end_lap: int = Field(gt=0)

    @model_validator(mode="after")
    def validate_lap_range(self) -> "RaceControlInterval":
        if self.start_lap > self.end_lap:
            raise ValueError("invalid lap range")
        return self


class RaceControlUpdateRequest(BaseModel):
    year: str = Field(min_length=1)
    session_type: str = Field(min_length=1)
    intervals: list[RaceControlInterval] = Field(default_factory=list, max_length=200)
