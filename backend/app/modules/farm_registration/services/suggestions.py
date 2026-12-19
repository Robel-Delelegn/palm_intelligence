"""Reviewable palm suggestions from georeferenced imagery."""

import base64
import io
import json
import math
from concurrent.futures import FIRST_EXCEPTION, ThreadPoolExecutor, wait
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol
from uuid import UUID, uuid4

import httpx
import numpy as np
import rasterio
from PIL import Image
from pydantic import BaseModel, Field
from pyproj import Geod, Transformer
from rasterio.enums import ColorInterp, Resampling
from rasterio.features import geometry_mask, geometry_window
from rasterio.io import MemoryFile
from rasterio.warp import transform_geom
from rasterio.windows import Window
from shapely import STRtree
from shapely.geometry import Point, Polygon, shape

from app.modules.farm_registration.schemas.records import Boundary, Latitude, Longitude

MAX_UPLOAD_BYTES = 40_000_000
MAX_PIXELS = 40_000_000
TILE_SIZE = 640
TILE_STEP = 544
MAX_TILES = 36
DETECTION_SECONDS = 125
MAX_REVIEW_TILES = 64
MIN_CONFIDENCE = 0.45
GEOD = Geod(ellps="WGS84")


class SuggestionError(ValueError):
    """The image or detector response cannot produce trustworthy suggestions."""


class DetectorUnavailable(RuntimeError):
    """The configured hosted detector cannot be reached or used."""


def _openai_http_error(response: httpx.Response) -> str:
    """Return a useful provider failure without exposing credentials or raw API details."""
    status = response.status_code
    if status == 400:
        return "OpenAI rejected the detector request (HTTP 400). Check the model and image input."
    if status == 401:
        return "OpenAI rejected the API key (HTTP 401). Check OPENAI_API_KEY on the backend."
    if status == 403:
        return "OpenAI denied access (HTTP 403). Check the API key and model permissions."
    if status == 404:
        return (
            "OpenAI could not find the configured model (HTTP 404). "
            "Check OPENAI_PALM_DETECTOR_MODEL."
        )
    if status == 429:
        try:
            code = (response.json().get("error") or {}).get("code")
        except (ValueError, AttributeError):
            code = None
        if code in {
            "credit_balance_exhausted",
            "organization_spend_limit_exceeded",
            "project_spend_limit_exceeded",
            "api_key_spend_limit_exceeded",
            "organization_usage_limit_exceeded",
        }:
            return "OpenAI API credits or a spending limit have been reached (HTTP 429)."
        return "OpenAI rate limit reached (HTTP 429). Wait and try a smaller farm area."
    if status >= 500:
        return "OpenAI service is temporarily unavailable. Try again later."
    return f"OpenAI rejected the detector request (HTTP {status})."


@dataclass(frozen=True)
class Detection:
    x: float
    y: float
    width: float
    height: float
    confidence: float | None


class PalmDetector(Protocol):
    model_id: str

    def detect(self, jpeg: bytes) -> list[Detection]: ...


class RoboflowPalmDetector:
    """Hosted object detection; the key stays on the backend."""

    def __init__(self, api_key: str, model_id: str):
        self.api_key = api_key
        self.model_id = model_id

    @property
    def configured(self) -> bool:
        return bool(self.api_key)

    def detect(self, jpeg: bytes) -> list[Detection]:
        if not self.configured:
            raise DetectorUnavailable("Set ROBOFLOW_API_KEY in backend/.env to find palms")
        try:
            response = httpx.post(
                f"https://serverless.roboflow.com/{self.model_id}",
                content=base64.b64encode(jpeg),
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                timeout=15,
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


class OpenAIPalmDetector:
    """Ask a vision model for crown boxes; its output has no calibrated score."""

    def __init__(self, api_key: str, model_id: str = "gpt-6.3-astra", max_tiles: int = 4):
        if not 1 <= max_tiles <= 4:
            raise ValueError("OPENAI_PALM_MAX_TILES must be between 1 and 4")
        self.max_tiles = max_tiles
        self.api_key = api_key
        self.model_id = model_id

    @property
    def configured(self) -> bool:
        return bool(self.api_key)

    def detect(self, jpeg: bytes) -> list[Detection]:
        if not self.configured:
            raise DetectorUnavailable(
                "Set OPENAI_API_KEY in backend/.env to use GPT palm detection"
            )
        try:
            with Image.open(io.BytesIO(jpeg)) as image:
                width, height = image.size
        except (OSError, ValueError) as exc:
            raise DetectorUnavailable("GPT palm detector received an invalid JPEG tile") from exc
        schema = {
            "type": "object",
            "properties": {
                "detections": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            key: {"type": "number"} for key in ("x", "y", "width", "height")
                        },
                        "required": ["x", "y", "width", "height"],
                        "additionalProperties": False,
                    },
                }
            },
            "required": ["detections"],
            "additionalProperties": False,
        }
        try:
            response = httpx.post(
                "https://api.openai.com/v1/responses",
                headers={"Authorization": f"Bearer {self.api_key}"},
                json={
                    "model": self.model_id,
                    "store": False,
                    "max_output_tokens": 6000,
                    "input": [
                        {
                            "role": "system",
                            "content": (
                                "Locate date palm crowns in overhead farm imagery. "
                                "Return only real, visibly identifiable palm crowns. "
                                "Each box must tightly cover one crown. Use pixel coordinates: "
                                "x and y are the box center; width and height are full extents. "
                                "Do not guess obscured or ambiguous palms. "
                                "Do not include dark masked pixels outside the farm."
                            ),
                        },
                        {
                            "role": "user",
                            "content": [
                                {
                                    "type": "input_text",
                                    "text": (
                                        f"Tile size: {width} by {height} pixels. "
                                        "Find every clearly visible date palm crown. Keep all box "
                                        "centers inside the image and use exact pixel units."
                                    ),
                                },
                                {
                                    "type": "input_image",
                                    "image_url": "data:image/jpeg;base64,"
                                    + base64.b64encode(jpeg).decode("ascii"),
                                    "detail": "high",
                                },
                            ],
                        },
                    ],
                    "text": {
                        "format": {
                            "type": "json_schema",
                            "name": "palm_crown_boxes",
                            "strict": True,
                            "schema": schema,
                        }
                    },
                },
                timeout=90,
            )
            response.raise_for_status()
            payload = response.json()
        except httpx.HTTPStatusError as exc:
            raise DetectorUnavailable(_openai_http_error(exc.response)) from exc
        except httpx.TimeoutException as exc:
            raise DetectorUnavailable(
                "OpenAI detector request timed out. Try a smaller farm area."
            ) from exc
        except httpx.RequestError as exc:
            raise DetectorUnavailable(
                "The backend could not reach OpenAI. Check its connection."
            ) from exc
        except ValueError as exc:
            raise DetectorUnavailable(
                "OpenAI returned a response the detector could not read."
            ) from exc
        try:
            if payload["status"] != "completed":
                reason = (payload.get("incomplete_details") or {}).get("reason")
                if reason == "max_output_tokens":
                    raise DetectorUnavailable(
                        "OpenAI ran out of output tokens. Try a smaller farm area."
                    )
                raise DetectorUnavailable("OpenAI returned an incomplete response. Try again.")
            texts = [
                item["text"]
                for output in payload["output"]
                if output.get("type") == "message"
                for item in output["content"]
                if item.get("type") == "output_text"
            ]
            if len(texts) != 1:
                raise ValueError("missing structured output")
            boxes = json.loads(texts[0])["detections"]
            if not isinstance(boxes, list) or len(boxes) > 256:
                raise ValueError("invalid detections")
            return [
                Detection(
                    x=float(box["x"]),
                    y=float(box["y"]),
                    width=float(box["width"]),
                    height=float(box["height"]),
                    confidence=None,
                )
                for box in boxes
            ]
        except (KeyError, TypeError, ValueError, OverflowError) as exc:
            raise DetectorUnavailable(
                "GPT palm detector returned an invalid or incomplete response"
            ) from exc


class ImageOption(BaseModel):
    acquisition_id: UUID
    name: str


class DetectionOptions(BaseModel):
    configured: bool
    roboflow_configured: bool
    openai_configured: bool
    openai_model_id: str
    images: list[ImageOption]


class PalmSuggestion(BaseModel):
    suggestion_id: UUID
    longitude: Longitude
    latitude: Latitude
    crown_radius_m: float = Field(ge=0.5, le=20)
    confidence: float | None = Field(ge=0, le=1)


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
        raise SuggestionError("Upload a GeoTIFF no larger than 40 MB")
    if not image_bytes.startswith((b"II*\x00", b"MM\x00*", b"II+\x00", b"MM\x00+")):
        raise SuggestionError("The file is not a readable GeoTIFF")
    try:
        with MemoryFile(image_bytes) as memory, memory.open(driver="GTiff") as raster:
            return _suggest(raster, boundary, detector)
    except (rasterio.errors.RasterioError, ValueError) as exc:
        if isinstance(exc, SuggestionError):
            raise
        raise SuggestionError("The file is not a readable GeoTIFF") from exc


def suggest_imported(
    path: Path, acquisition, boundary: Boundary, detector: PalmDetector
) -> SuggestionResult:
    try:
        with rasterio.open(path, driver="GTiff") as raster:
            return _suggest(raster, boundary, detector, acquisition)
    except (rasterio.errors.RasterioError, OSError) as exc:
        raise SuggestionError("The file is not a readable GeoTIFF") from exc


def _suggest(
    raster, boundary: Boundary, detector: PalmDetector, acquisition=None
) -> SuggestionResult:
    if (
        raster.driver != "GTiff"
        or raster.crs is None
        or raster.transform.is_identity
        or abs(raster.transform.determinant) < 1e-20
    ):
        raise SuggestionError("Upload a georeferenced GeoTIFF with a valid CRS")
    geometry = transform_geom("EPSG:4326", raster.crs, boundary.model_dump())
    if acquisition is None:
        if raster.count not in (3, 4) or raster.dtypes[:3] != ("uint8", "uint8", "uint8"):
            raise SuggestionError("The GeoTIFF must have 8-bit RGB in bands 1, 2 and 3")
        colors = raster.colorinterp[:3]
        if colors != (ColorInterp.red, ColorInterp.green, ColorInterp.blue) and any(
            color != ColorInterp.undefined for color in colors
        ):
            raise SuggestionError("GeoTIFF bands 1, 2 and 3 are not marked as RGB")
        region = Window(0, 0, raster.width, raster.height)
        bands = []
    else:
        # Read only the farm window, even when the imported scene covers a region.
        try:
            region = geometry_window(raster, [geometry])
        except rasterio.errors.WindowError as exc:
            raise SuggestionError("The image does not overlap the selected farm area") from exc
        bands = [acquisition.bands[name] for name in ("red", "green", "blue")]
    transform = raster.window_transform(region)
    width_px, height_px = int(region.width), int(region.height)

    def read_rgb(window, **kwargs):
        if not bands:
            return raster.read([1, 2, 3], window=window, **kwargs)
        window = Window(
            region.col_off + window.col_off,
            region.row_off + window.row_off,
            window.width,
            window.height,
        )
        raw = raster.read([b.index for b in bands], window=window, masked=True, **kwargs)
        valid = ~np.ma.getmaskarray(raw).any(axis=0)
        rgb = raw.data.astype(np.float32)
        for channel, band in enumerate(bands):
            valid &= ~np.isin(raw.data[channel], band.invalid_values)
            rgb[channel] = rgb[channel] * band.scale + band.offset
        if acquisition.quality_band:
            quality = acquisition.quality_band
            mask = raster.read(
                quality.index, window=window, out_shape=valid.shape, resampling=Resampling.nearest
            )
            valid &= np.isin(mask, quality.valid_values)
        # Display gamma only. Measurement processing retains the source reflectance.
        rgb[:, ~valid | ~np.isfinite(rgb).all(axis=0)] = 0
        return np.rint(255 * np.sqrt(rgb.clip(0, 1))).astype(np.uint8)

    if max(width_px, height_px) > TILE_SIZE * MAX_REVIEW_TILES:
        raise SuggestionError("Farm area needs too many review tiles; split the image")
    if width_px * height_px > MAX_PIXELS:
        raise SuggestionError("Image exceeds 40 megapixels; split it into farm-sized images")
    columns, rows = _starts(width_px), _starts(height_px)
    projection = Transformer.from_crs(raster.crs, "EPSG:4326", always_xy=True)
    corners = [
        _point(transform, projection, c, r)
        for c, r in (
            (0, 0),
            (width_px, 0),
            (width_px, height_px),
            (0, height_px),
        )
    ]
    if not all(math.isfinite(v) for point in corners for v in point):
        raise SuggestionError("Image coordinates cannot be transformed to WGS84")
    footprint = Polygon(corners)
    farm = shape(boundary.model_dump())
    if (
        not footprint.is_valid
        or not footprint.intersects(farm)
        or footprint.intersection(farm).area == 0
    ):
        raise SuggestionError("The image does not overlap the selected farm area")
    coverage = max(0.0, min(100.0, 100 * footprint.intersection(farm).area / farm.area))

    scale = min(1, 1400 / max(width_px, height_px))
    preview_width = max(1, round(width_px * scale))
    preview_height = max(1, round(height_px * scale))
    preview_rgb = read_rgb(
        Window(0, 0, width_px, height_px),
        out_shape=(3, preview_height, preview_width),
        resampling=Resampling.bilinear,
    )
    tiles: list[tuple[int, int, int, int, bytes]] = []
    for row in rows:
        for column in columns:
            width = min(TILE_SIZE, width_px - column)
            height = min(TILE_SIZE, height_px - row)
            tile_footprint = Polygon(
                [
                    _point(transform, projection, c, r)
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
                raise SuggestionError("Farm area needs too many detector tiles; split the image")
            tile = read_rgb(Window(column, row, width, height))
            # The hosted service only sees visible pixels inside the farm.
            mask = geometry_mask(
                [geometry], (height, width), transform * rasterio.Affine.translation(column, row)
            )
            tile[:, mask] = 0
            if tile.any():
                tiles.append((column, row, width, height, _jpeg(tile)))

    if len(tiles) > getattr(detector, "max_tiles", MAX_TILES):
        raise SuggestionError(
            "This area exceeds the detector request limit. Choose a smaller area or image."
        )

    # Review windows never overlap, so the map's opacity stays consistent.
    review_tiles: list[ImageTile] = []
    for row in range(0, height_px, TILE_SIZE):
        for column in range(0, width_px, TILE_SIZE):
            width = min(TILE_SIZE, width_px - column)
            height = min(TILE_SIZE, height_px - row)
            tile_corners = [
                _point(transform, projection, c, r)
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
            rgb = read_rgb(Window(column, row, width, height))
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

    if not tiles:
        raise SuggestionError("No usable RGB pixels inside this farm")
    candidates: list[PalmSuggestion] = []
    # Leave time for raster processing and response delivery before the proxy's 180 s deadline.
    pool = ThreadPoolExecutor(max_workers=4)
    try:
        futures = [pool.submit(detector.detect, tile[4]) for tile in tiles]
        finished, pending = wait(futures, timeout=DETECTION_SECONDS, return_when=FIRST_EXCEPTION)
        for job in finished:
            job.result()  # Relay provider failures before processing any boxes.
        if pending:
            raise DetectorUnavailable(
                "Detection timed out. Choose a smaller area or mark palms manually."
            )
        detections = [job.result() for job in futures]
    finally:
        # Queued calls must not keep starting after failure or timeout.
        pool.shutdown(wait=False, cancel_futures=True)
    for (column, row, width, height, _), boxes in zip(tiles, detections, strict=True):
        for box in boxes:
            if not all(math.isfinite(v) for v in (box.x, box.y, box.width, box.height)):
                continue
            if not (
                (box.confidence is None or MIN_CONFIDENCE <= box.confidence <= 1)
                and 0 <= box.x < width
                and 0 <= box.y < height
                and box.width > 0
                and box.height > 0
            ):
                continue
            pixel_column, pixel_row = column + box.x, row + box.y
            longitude, latitude = _point(transform, projection, pixel_column, pixel_row)
            if not farm.covers(Point(longitude, latitude)):
                continue
            radius = _radius_m(
                transform, projection, pixel_column, pixel_row, box.width, box.height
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

    # Spatial index avoids comparing every pair in dense plantations.
    ordered = sorted(candidates, key=lambda item: item.confidence or 0, reverse=True)
    points = [Point(item.longitude, item.latitude) for item in ordered]
    tree = STRtree(points)
    accepted = []
    kept = set()
    for i, candidate in enumerate(ordered):
        lon, lat = candidate.longitude, candidate.latitude
        # Conservative geographic envelope for the maximum 20 m radius.
        extent = 0.00021 / max(0.000001, math.cos(math.radians(lat)))
        nearby = tree.query(points[i], predicate="dwithin", distance=extent)
        if any(
            GEOD.inv(lon, lat, ordered[j].longitude, ordered[j].latitude)[2]
            < max(1, min(candidate.crown_radius_m, ordered[j].crown_radius_m))
            for j in nearby
            if j in kept
        ):
            continue
        accepted.append(candidate)
        kept.add(i)
    return SuggestionResult(
        suggestions=accepted,
        preview=preview,
        model_id=detector.model_id,
        coverage_percent=round(coverage, 1),
        tile_count=len(tiles),
    )
