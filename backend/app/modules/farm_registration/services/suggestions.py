"""Reviewable palm suggestions from an uploaded, georeferenced RGB image."""

import base64
import io
import math
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from typing import Protocol
from uuid import UUID, uuid4

import httpx
import numpy as np
import rasterio
from PIL import Image
from pydantic import BaseModel, Field
from pyproj import Geod, Transformer
from rasterio.enums import ColorInterp, Resampling
from rasterio.io import MemoryFile
from rasterio.windows import Window
from shapely.geometry import Point, Polygon, shape

from app.modules.farm_registration.schemas.records import Boundary, Latitude, Longitude

MAX_UPLOAD_BYTES = 32_000_000
MAX_PIXELS = 40_000_000
TILE_SIZE = 640
TILE_STEP = 544
MAX_TILES = 24
MAX_REVIEW_TILES = 64
MIN_CONFIDENCE = 0.45
GEOD = Geod(ellps="WGS84")


class SuggestionError(ValueError):
    """The image or detector response cannot produce trustworthy suggestions."""


class DetectorUnavailable(RuntimeError):
    """The configured hosted detector cannot be reached or used."""


@dataclass(frozen=True)
class Detection:
    x: float
    y: float
    width: float
    height: float
    confidence: float


class PalmDetector(Protocol):
    model_id: str

    def detect(self, jpeg: bytes) -> list[Detection]: ...


class RoboflowPalmDetector:
    """Hosted object detection; the key stays on the backend."""

    def __init__(self, api_key: str, model_id: str):
        self.api_key = api_key
        self.model_id = model_id

    def detect(self, jpeg: bytes) -> list[Detection]:
        if not self.api_key:
            raise DetectorUnavailable("Set ROBOFLOW_API_KEY in backend/.env to find palms")
        try:
            response = httpx.post(
                f"https://serverless.roboflow.com/{self.model_id}",
                content=base64.b64encode(jpeg),
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                timeout=20,
            )
            response.raise_for_status()
            payload = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise DetectorUnavailable(
                "Palm detector failed; check its key, model and connection"
            ) from exc
        try:
            predictions = payload["predictions"]
            if not isinstance(predictions, list):
                raise TypeError("predictions must be a list")
            return [
                Detection(
                    x=float(item["x"]),
                    y=float(item["y"]),
                    width=float(item["width"]),
                    height=float(item["height"]),
                    confidence=float(item["confidence"]),
                )
                for item in predictions
            ]
        except (KeyError, TypeError, ValueError) as exc:
            raise DetectorUnavailable("Palm detector returned an invalid response") from exc


class PalmSuggestion(BaseModel):
    suggestion_id: UUID
    longitude: Longitude
    latitude: Latitude
    crown_radius_m: float = Field(ge=0.5, le=20)
    confidence: float = Field(ge=0, le=1)


class ImageTile(BaseModel):
    data_url: str
    # MapLibre image-source order: top left, top right, bottom right, bottom left.
    corners: list[tuple[Longitude, Latitude]] = Field(min_length=4, max_length=4)


class ImagePreview(ImageTile):
    # Native-resolution windows let a farmer inspect crowns after zooming in.
    review_tiles: list[ImageTile] = Field(max_length=MAX_REVIEW_TILES)


class SuggestionResult(BaseModel):
    suggestions: list[PalmSuggestion]
    preview: ImagePreview
    model_id: str
    coverage_percent: float = Field(ge=0, le=100)
    tile_count: int


def _starts(length: int) -> list[int]:
    if length <= TILE_SIZE:
        return [0]
    values = list(range(0, length - TILE_SIZE + 1, TILE_STEP))
    if values[-1] != length - TILE_SIZE:
        values.append(length - TILE_SIZE)
    return values


def _jpeg(rgb: np.ndarray, quality: int = 85) -> bytes:
    image = Image.fromarray(np.moveaxis(rgb, 0, -1), mode="RGB")
    output = io.BytesIO()
    image.save(output, format="JPEG", quality=quality)
    return output.getvalue()


def _point(transform, projection, column: float, row: float) -> tuple[float, float]:
    x, y = transform @ (column, row)
    return projection.transform(x, y)


def _radius_m(
    transform, projection, column: float, row: float, width: float, height: float
) -> float:
    left = _point(transform, projection, column - width / 2, row)
    right = _point(transform, projection, column + width / 2, row)
    top = _point(transform, projection, column, row - height / 2)
    bottom = _point(transform, projection, column, row + height / 2)
    diameter_x = GEOD.inv(*left, *right)[2]
    diameter_y = GEOD.inv(*top, *bottom)[2]
    return (diameter_x + diameter_y) / 4


def suggest_palms(
    image_bytes: bytes, boundary: Boundary, detector: PalmDetector
) -> SuggestionResult:
    if not image_bytes or len(image_bytes) > MAX_UPLOAD_BYTES:
        raise SuggestionError("Upload a GeoTIFF no larger than 32 MB")
    try:
        memory = MemoryFile(image_bytes)
        raster = memory.open()
    except (rasterio.errors.RasterioError, ValueError) as exc:
        raise SuggestionError("The file is not a readable GeoTIFF") from exc

    with memory, raster:
        if raster.driver != "GTiff" or raster.crs is None or raster.transform.is_identity:
            raise SuggestionError("Upload a georeferenced GeoTIFF with a valid CRS")
        if raster.count < 3 or raster.dtypes[:3] != ("uint8", "uint8", "uint8"):
            raise SuggestionError("The GeoTIFF must have 8-bit RGB in bands 1, 2 and 3")
        colors = raster.colorinterp[:3]
        if colors != (ColorInterp.red, ColorInterp.green, ColorInterp.blue) and any(
            color != ColorInterp.undefined for color in colors
        ):
            raise SuggestionError("GeoTIFF bands 1, 2 and 3 are not marked as RGB")
        if raster.width * raster.height > MAX_PIXELS:
            raise SuggestionError("Image exceeds 40 megapixels; split it into farm-sized images")
        columns, rows = _starts(raster.width), _starts(raster.height)
        projection = Transformer.from_crs(raster.crs, "EPSG:4326", always_xy=True)
        corners = [
            _point(raster.transform, projection, c, r)
            for c, r in (
                (0, 0),
                (raster.width, 0),
                (raster.width, raster.height),
                (0, raster.height),
            )
        ]
        if not all(math.isfinite(v) for point in corners for v in point):
            raise SuggestionError("Image coordinates cannot be transformed to WGS84")
        footprint = Polygon(corners)
        farm = shape(boundary.model_dump())
        if not footprint.is_valid or not footprint.intersects(farm):
            raise SuggestionError("The image does not overlap the selected farm area")
        coverage = max(0.0, min(100.0, 100 * footprint.intersection(farm).area / farm.area))

        scale = min(1, 1400 / max(raster.width, raster.height))
        preview_width = max(1, round(raster.width * scale))
        preview_height = max(1, round(raster.height * scale))
        preview_rgb = raster.read(
            [1, 2, 3],
            out_shape=(3, preview_height, preview_width),
            resampling=Resampling.bilinear,
        )
        tiles: list[tuple[int, int, int, int, bytes]] = []
        for row in rows:
            for column in columns:
                width = min(TILE_SIZE, raster.width - column)
                height = min(TILE_SIZE, raster.height - row)
                tile_footprint = Polygon(
                    [
                        _point(raster.transform, projection, c, r)
                        for c, r in (
                            (column, row),
                            (column + width, row),
                            (column + width, row + height),
                            (column, row + height),
                        )
                    ]
                )
                if not tile_footprint.intersects(farm):
                    continue
                if len(tiles) >= MAX_TILES:
                    raise SuggestionError(
                        "Farm area needs too many detector tiles; split the image"
                    )
                tile = raster.read([1, 2, 3], window=Window(column, row, width, height))
                tiles.append((column, row, width, height, _jpeg(tile)))

        # Review windows never overlap, so the map's opacity stays consistent.
        review_tiles: list[ImageTile] = []
        for row in range(0, raster.height, TILE_SIZE):
            for column in range(0, raster.width, TILE_SIZE):
                width = min(TILE_SIZE, raster.width - column)
                height = min(TILE_SIZE, raster.height - row)
                tile_corners = [
                    _point(raster.transform, projection, c, r)
                    for c, r in (
                        (column, row),
                        (column + width, row),
                        (column + width, row + height),
                        (column, row + height),
                    )
                ]
                if not Polygon(tile_corners).intersects(farm):
                    continue
                if len(review_tiles) >= MAX_REVIEW_TILES:
                    raise SuggestionError("Farm area needs too many review tiles; split the image")
                rgb = raster.read([1, 2, 3], window=Window(column, row, width, height))
                review_tiles.append(
                    ImageTile(
                        data_url="data:image/jpeg;base64," + base64.b64encode(_jpeg(rgb)).decode(),
                        corners=tile_corners,
                    )
                )

        preview = ImagePreview(
            data_url="data:image/jpeg;base64," + base64.b64encode(_jpeg(preview_rgb, 75)).decode(),
            corners=corners,
            review_tiles=review_tiles,
        )

        candidates: list[PalmSuggestion] = []
        # Read TIFF windows serially; only hosted calls run concurrently.
        with ThreadPoolExecutor(max_workers=4) as pool:
            detections = pool.map(detector.detect, (tile[4] for tile in tiles))
            for (column, row, width, height, _), boxes in zip(tiles, detections, strict=True):
                for box in boxes:
                    if not all(
                        math.isfinite(v)
                        for v in (box.x, box.y, box.width, box.height, box.confidence)
                    ):
                        continue
                    if not (
                        MIN_CONFIDENCE <= box.confidence <= 1
                        and 0 <= box.x < width
                        and 0 <= box.y < height
                        and box.width > 0
                        and box.height > 0
                    ):
                        continue
                    pixel_column, pixel_row = column + box.x, row + box.y
                    longitude, latitude = _point(
                        raster.transform, projection, pixel_column, pixel_row
                    )
                    if not farm.covers(Point(longitude, latitude)):
                        continue
                    radius = _radius_m(
                        raster.transform, projection, pixel_column, pixel_row, box.width, box.height
                    )
                    if not 0.5 <= radius <= 20:
                        continue
                    candidates.append(
                        PalmSuggestion(
                            suggestion_id=uuid4(),
                            longitude=longitude,
                            latitude=latitude,
                            crown_radius_m=round(radius, 1),
                            confidence=box.confidence,
                        )
                    )

        # Overlapping tiles can detect the same crown twice. Keep the stronger box.
        accepted: list[PalmSuggestion] = []
        for candidate in sorted(candidates, key=lambda item: item.confidence, reverse=True):
            if any(
                GEOD.inv(candidate.longitude, candidate.latitude, other.longitude, other.latitude)[
                    2
                ]
                < max(1, min(candidate.crown_radius_m, other.crown_radius_m))
                for other in accepted
            ):
                continue
            accepted.append(candidate)
        return SuggestionResult(
            suggestions=accepted,
            preview=preview,
            model_id=detector.model_id,
            coverage_percent=round(coverage, 1),
            tile_count=len(tiles),
        )
