"""Version 1 registration contracts. Coordinates use WGS84 longitude, latitude."""

from datetime import datetime
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator
from shapely.geometry import Point, shape
from shapely.validation import explain_validity

Longitude = Annotated[float, Field(ge=-180, le=180, allow_inf_nan=False)]
Latitude = Annotated[float, Field(ge=-90, le=90, allow_inf_nan=False)]
Position = tuple[Longitude, Latitude]
Name = Annotated[str, Field(min_length=1, max_length=160)]


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Boundary(Contract):
    type: Literal["Polygon"] = "Polygon"
    coordinates: Annotated[list[list[Position]], Field(min_length=1)]

    @model_validator(mode="after")
    def valid_polygon(self) -> Self:
        for ring in self.coordinates:
            if len(ring) < 4 or ring[0] != ring[-1]:
                raise ValueError(
                    "Each polygon ring must have at least four positions and be closed"
                )
        polygon = shape(self.model_dump())
        if polygon.is_empty or not polygon.is_valid or polygon.area == 0:
            raise ValueError(f"Invalid farm boundary: {explain_validity(polygon)}")
        if polygon.bounds[2] - polygon.bounds[0] > 180:
            raise ValueError("Boundaries crossing the antimeridian are not supported")
        return self


class FarmInput(Contract):
    farm_id: UUID
    name: Name
    is_synthetic: bool
    boundary: Boundary


class PalmInput(Contract):
    palm_id: UUID
    label: Name
    longitude: Longitude
    latitude: Latitude
    crown_radius_m: Annotated[float, Field(gt=0, allow_inf_nan=False)] | None = None
    crown_radius_source: Literal["estimated", "measured"] | None = None
    variety: Name | None = None
    age_years: Annotated[float, Field(ge=0, allow_inf_nan=False)] | None = None

    @model_validator(mode="after")
    def radius_has_source(self) -> Self:
        if (self.crown_radius_m is None) != (self.crown_radius_source is None):
            raise ValueError("Supply crown_radius_m and crown_radius_source together, or omit both")
        return self


class FarmImport(Contract):
    schema_version: Literal["1.0"]
    farm: FarmInput
    palms: Annotated[list[PalmInput], Field(max_length=10000)]

    @model_validator(mode="after")
    def palms_belong_to_farm(self) -> Self:
        polygon = shape(self.farm.boundary.model_dump())
        ids: set[UUID] = set()
        labels: set[str] = set()
        for index, palm in enumerate(self.palms):
            if palm.palm_id in ids or palm.label in labels:
                raise ValueError(f"palms[{index}]: duplicate palm ID or label")
            if not polygon.covers(Point(palm.longitude, palm.latitude)):
                raise ValueError(
                    f"palms[{index}] ({palm.label}): coordinate is outside farm boundary"
                )
            ids.add(palm.palm_id)
            labels.add(palm.label)
        return self


class FarmRecord(FarmInput):
    registered_at: datetime
    revision: Annotated[int, Field(ge=1)] = 1


class RegistrationUpdate(Contract):
    expected_revision: Annotated[int, Field(ge=1)]
    registration: FarmImport


class PalmRecord(PalmInput):
    farm_id: UUID
    is_synthetic: bool
    registered_at: datetime


class PointGeometry(Contract):
    type: Literal["Point"] = "Point"
    coordinates: Position


class FarmFeature(Contract):
    type: Literal["Feature"] = "Feature"
    id: UUID
    geometry: Boundary
    properties: FarmRecord


class PalmFeature(Contract):
    type: Literal["Feature"] = "Feature"
    id: UUID
    geometry: PointGeometry
    properties: PalmRecord


class FarmMap(Contract):
    type: Literal["FeatureCollection"] = "FeatureCollection"
    features: list[FarmFeature | PalmFeature]


class ImportResult(Contract):
    farm_id: UUID
    palm_count: int
    outcome: Literal["created", "unchanged"]
