"""Metric crown extraction with shared aligned pixels and explicit coverage checks."""

from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from uuid import UUID

import numpy as np
from pyproj import CRS, Transformer
from rasterio.features import geometry_mask, geometry_window
from shapely.geometry import Point, mapping
from shapely.ops import transform

from app.core.statistics import summarize
from app.modules.farm_registration.schemas.records import PalmRecord
from app.modules.satellite_processing.schemas.records import (
    AcquisitionRecord,
    CrownGeometry,
    ObservationQuality,
    SpectralObservation,
)


@dataclass
class CrownPixels:
    observation: SpectralObservation
    values: dict[str, np.ndarray]
    valid: np.ndarray


def extract_crown(
    source, acquisition: AcquisitionRecord, palm: PalmRecord, run_id: UUID, output: Path
) -> CrownPixels:
    quality = ObservationQuality(status="insufficient_data")
    observation = SpectralObservation(
        run_id=run_id,
        farm_id=palm.farm_id,
        palm_id=palm.palm_id,
        acquisition_id=acquisition.acquisition_id,
        processed_at=datetime.now(UTC),
        geometry=CrownGeometry(
            longitude=palm.longitude, latitude=palm.latitude, radius_m=palm.crown_radius_m
        ),
        quality=quality,
        band_values={},
    )
    empty = CrownPixels(observation, {}, np.zeros((0, 0), dtype=bool))
    if palm.crown_radius_m is None:
        quality.reasons.append("Crown radius is not recorded")
        return empty
    local = CRS.from_proj4(
        f"+proj=aeqd +lat_0={palm.latitude} +lon_0={palm.longitude} +datum=WGS84 +units=m"
    )
    to_raster = Transformer.from_crs(local, source.crs, always_xy=True)
    to_local = Transformer.from_crs(source.crs, local, always_xy=True)
    crown = transform(to_raster.transform, Point(0, 0).buffer(palm.crown_radius_m, quad_segs=64))
    window = geometry_window(source, [mapping(crown)], boundless=True)
    width, height = int(window.width), int(window.height)
    if width * height > 1_000_000:
        quality.reasons.append("Crown extraction exceeds the local processing limit")
        return empty
    inside = geometry_mask(
        [mapping(crown)], (height, width), source.window_transform(window), invert=True
    )
    quality.crown_pixel_count = int(inside.sum())
    rows, cols = np.indices(inside.shape)
    covered = (
        (rows + window.row_off >= 0)
        & (rows + window.row_off < source.height)
        & (cols + window.col_off >= 0)
        & (cols + window.col_off < source.width)
        & inside
    )
    quality.covered_pixel_count = int(covered.sum())
    valid = covered.copy()
    values = {}
    for name, band in acquisition.bands.items():
        raw = source.read(band.index, window=window, masked=True, boundless=True)
        calibrated = raw.data.astype(np.float64) * band.scale + band.offset
        band_valid = (
            ~np.ma.getmaskarray(raw)
            & np.isfinite(calibrated)
            & (calibrated >= 0)
            & (calibrated <= 1)
        )
        if band.invalid_values:
            band_valid &= ~np.isin(raw.data, band.invalid_values)
        valid &= band_valid
        values[name] = calibrated
    if acquisition.quality_band:
        qa = acquisition.quality_band
        raw_qa = source.read(qa.index, window=window, masked=True, boundless=True)
        valid &= ~np.ma.getmaskarray(raw_qa) & np.isin(raw_qa.data, qa.valid_values)
    else:
        quality.warnings.append(
            "No cloud/shadow mask supplied; mixed soil and shadow pixels may remain"
        )
    quality.valid_pixel_count = int(valid.sum())
    if quality.crown_pixel_count:
        quality.valid_fraction = quality.valid_pixel_count / quality.crown_pixel_count
        quality.coverage_fraction = quality.covered_pixel_count / quality.crown_pixel_count
    x, y = to_raster.transform(0, 0)
    col, row = (~source.transform) * (x, y)
    positions = [
        to_local.transform(*(source.transform * p))
        for p in [(col, row), (col + 1, row), (col, row + 1)]
    ]
    vectors = np.array(positions[1:]) - np.array(positions[0])
    quality.pixel_size_m = tuple(float(np.linalg.norm(v)) for v in vectors)
    pixel_area = abs(float(np.linalg.det(vectors)))
    if acquisition.native_resolution_m is not None:
        quality.effective_native_pixel_count = quality.valid_pixel_count * min(
            1, pixel_area / acquisition.native_resolution_m**2
        )
        if (
            quality.effective_native_pixel_count < 3
            or palm.crown_radius_m * 2 < acquisition.native_resolution_m * 2
        ):
            quality.reasons.append("Native multispectral resolution is too coarse for this crown")
    else:
        quality.warnings.append(
            "Native sensor resolution is unknown; "
            "displayed pixels are not independent spectral measurements"
        )
    if not quality.crown_pixel_count:
        quality.reasons.append("No pixel centers fall inside this crown")
    if quality.valid_pixel_count < quality.minimum_valid_pixels:
        quality.reasons.append("Fewer than 3 usable crown pixels")
    if quality.valid_fraction < quality.minimum_valid_fraction:
        quality.reasons.append("Less than 50% of crown pixels are usable")
    if quality.coverage_fraction < 1:
        quality.warnings.append("The image only partially covers the crown")
    if acquisition.source_kind == "rgb_proxy":
        quality.warnings.append(
            "RGB channel substitutions are a visual prototype, "
            "not infrared measurements or health evidence"
        )
    else:
        quality.warnings.append(
            "Crown alignment and soil/shadow contamination require visual verification"
        )
    if not quality.reasons:
        quality.status = "usable"
    observation.band_values = {
        name: stats
        for name, value in values.items()
        if (stats := summarize(value[valid])) is not None
    }
    observation.raster_window = (int(window.col_off), int(window.row_off), width, height)
    artifact = f"{observation.observation_id}.npz"
    np.savez_compressed(output / artifact, **values, valid_mask=valid, crown_mask=inside)
    observation.pixel_artifact = f"{run_id}/{artifact}"
    return CrownPixels(observation, values, valid)
