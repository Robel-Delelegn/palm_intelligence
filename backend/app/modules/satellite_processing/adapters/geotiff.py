"""Explicit, local GeoTIFF metadata inspection; no guessed spectral band identities."""

import hashlib
from datetime import UTC, datetime
from pathlib import Path

import rasterio

from app.modules.satellite_processing.schemas.records import AcquisitionManifest, AcquisitionRecord


class ImageryError(ValueError):
    pass


def checksum(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def inspect_acquisition(
    manifest: AcquisitionManifest, base_directory: Path
) -> tuple[AcquisitionRecord, Path]:
    path = Path(manifest.raster_path).expanduser()
    path = (base_directory / path).resolve() if not path.is_absolute() else path.resolve()
    if not path.is_file() or path.suffix.lower() not in {".tif", ".tiff", ".geotiff"}:
        raise ImageryError("Supply a readable local GeoTIFF; remote URLs are not accepted")
    with rasterio.open(path) as source:
        if source.driver != "GTiff" or source.crs is None:
            raise ImageryError(
                "The input must be a GeoTIFF with a defined coordinate reference system"
            )
        if abs(source.transform.determinant) < 1e-20:
            raise ImageryError("The raster has a singular geographic transform")
        needed = [b.index for b in manifest.bands.values()]
        if manifest.quality_band:
            needed.append(manifest.quality_band.index)
        if max(needed) > source.count:
            raise ImageryError("A mapped band number is not present in this raster")
        metadata = manifest.model_dump(exclude={"schema_version", "raster_path"})
        record = AcquisitionRecord(
            **metadata,
            source_sha256=checksum(path),
            crs=source.crs.to_string(),
            width=source.width,
            height=source.height,
            band_count=source.count,
            raster_pixel_spacing=source.res,
            raster_transform=list(source.transform)[:6],
            band_descriptions=list(source.descriptions),
            registered_at=datetime.now(UTC),
        )
    return record, path
