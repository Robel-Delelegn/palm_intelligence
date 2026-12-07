"""Deterministic vegetation-index contracts; values are unitless, not diagnoses."""

from typing import Literal
from uuid import UUID

from pydantic import BaseModel

from app.core.statistics import Statistics


class IndexValue(BaseModel):
    name: Literal["ndvi", "ndre", "gndvi", "savi"]
    formula: str
    statistics: Statistics | None = None
    unavailable_reason: str | None = None


class IndexResult(BaseModel):
    observation_id: UUID
    calculation_version: str = "pixel-indices-v1"
    aggregation: str = (
        "Index calculated per valid pixel, then summarized; displayed value is median"
    )
    soil_adjustment_l: float = 0.5
    indices: list[IndexValue]
