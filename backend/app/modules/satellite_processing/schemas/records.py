"""Acquisition metadata, crown geometry snapshots and quality contracts."""

from datetime import datetime
from typing import Annotated, Literal, Self
from uuid import UUID, uuid4

from pydantic import AwareDatetime, Field, model_validator

from app.core.statistics import Statistics
from app.modules.farm_registration.schemas.records import Contract, Latitude, Longitude, Name

Finite = Annotated[float, Field(allow_inf_nan=False)]
Positive = Annotated[float, Field(gt=0, allow_inf_nan=False)]
BandName = Literal["coastal_blue", "blue", "green", "yellow", "red", "red_edge", "nir", "nir2"]


class BandDefinition(Contract):
    index: Annotated[int, Field(ge=1)]
    scale: Positive
    offset: Finite
    invalid_values: list[Finite] = Field(default_factory=list)


class QualityBand(Contract):
    index: Annotated[int, Field(ge=1)]
    valid_values: Annotated[list[int], Field(min_length=1)]
    description: Name


class AcquisitionManifest(Contract):
    schema_version: Literal["1.0"] = "1.0"
    acquisition_id: UUID = Field(default_factory=uuid4)
    name: Name
    provider: Name
    sensor: Name
    acquired_at: AwareDatetime | None
    is_synthetic: bool = False
    source_kind: Literal["multispectral", "rgb_proxy", "synthetic"] = "multispectral"
    processing_level: Literal["surface_reflectance", "normalized_rgb_proxy"]
    native_resolution_m: Positive | None
    calibration_reference: Annotated[str, Field(min_length=1, max_length=2000)]
    raster_path: Annotated[str, Field(min_length=1)]
    bands: dict[BandName, BandDefinition]
    quality_band: QualityBand | None = None

    @model_validator(mode="after")
    def validate_metadata(self) -> Self:
        if not {"red", "nir"}.issubset(self.bands):
            raise ValueError("Explicit red and nir band mappings are required")
        indices = [band.index for band in self.bands.values()]
        if len(indices) != len(set(indices)):
            raise ValueError("Each spectral band must map to a different raster band")
        if self.quality_band and self.quality_band.index in indices:
            raise ValueError("The quality mask must be a separate band")
        if self.source_kind == "multispectral" and (
            self.native_resolution_m is None or self.processing_level != "surface_reflectance"
        ):
            raise ValueError(
                "Multispectral input needs native resolution and surface reflectance calibration"
            )
        if (
            self.acquired_at is None
            and self.source_kind == "multispectral"
            and not self.is_synthetic
        ):
            raise ValueError("Real acquisitions require a verified acquisition timestamp")
        return self


class AcquisitionRecord(Contract):
    acquisition_id: UUID
    name: str
    provider: str
    sensor: str
    acquired_at: datetime | None
    is_synthetic: bool
    processing_level: str
    source_kind: Literal["multispectral", "rgb_proxy", "synthetic"]
    native_resolution_m: float | None
    calibration_reference: str
    bands: dict[str, BandDefinition]
    quality_band: QualityBand | None
    source_sha256: str
    crs: str
    width: int
    height: int
    band_count: int
    raster_pixel_spacing: tuple[float, float]
    raster_transform: list[float]
    band_descriptions: list[str | None]
    registered_at: datetime


class CrownGeometry(Contract):
    longitude: Longitude
    latitude: Latitude
    radius_m: Positive | None


class ObservationQuality(Contract):
    status: Literal["usable", "insufficient_data"]
    crown_pixel_count: int = 0
    covered_pixel_count: int = 0
    valid_pixel_count: int = 0
    valid_fraction: float = 0
    coverage_fraction: float = 0
    effective_native_pixel_count: float | None = None
    pixel_size_m: tuple[float, float] | None = None
    reasons: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    policy_version: str = "crown-quality-v1"
    minimum_valid_pixels: int = 3
    minimum_valid_fraction: float = 0.5


class SpectralObservation(Contract):
    observation_id: UUID = Field(default_factory=uuid4)
    run_id: UUID
    farm_id: UUID
    palm_id: UUID
    acquisition_id: UUID
    processed_at: datetime
    geometry: CrownGeometry
    quality: ObservationQuality
    band_values: dict[str, Statistics]
    pixel_artifact: str | None = None
    raster_window: tuple[int, int, int, int] | None = None
