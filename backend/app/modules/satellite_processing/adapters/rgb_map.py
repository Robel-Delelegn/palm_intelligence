"""Crown-local Esri basemap pixels, with explicitly artificial spectral substitutions.

The map is RGB photography. No infrared, acquisition date or native GSD is inferred.
Only a fixed public imagery endpoint is contacted; no arbitrary URL is accepted.
"""

import io
import math
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import httpx
import numpy as np
import rasterio
from PIL import Image
from pyproj import Transformer
from rasterio.transform import from_origin

from app.modules.farm_registration.schemas.records import PalmRecord
from app.modules.satellite_processing.adapters.geotiff import ImageryError
from app.modules.satellite_processing.schemas.records import (
    AcquisitionManifest,
    BandDefinition,
    QualityBand,
)

ENDPOINT = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer"
ZOOM = 18
HALF_WORLD = 20037508.342789244
PIXEL_SIZE = 2 * HALF_WORLD / (2**ZOOM * 256)
TILE_SPAN = PIXEL_SIZE * 256
MAPPING = (
    "RGB preview v1: NIR = R/255; Red = B/255; Green = G/255; Red edge = (R+G)/510. "
    "These are display brightness proxies, not calibrated reflectance."
)


def proxy_bands(rgb: np.ndarray) -> np.ndarray:
    """Return float32 [pseudo-NIR, pseudo-red, green, pseudo-red-edge]."""
    channels = rgb.astype(np.float32) / 255
    red, green, blue = channels[..., 0], channels[..., 1], channels[..., 2]
    return np.stack([red, blue, green, (red + green) / 2])


def crown_tiles(palms: list[PalmRecord]) -> set[tuple[int, int]]:
    project = Transformer.from_crs(4326, 3857, always_xy=True)
    tiles = set()
    for palm in palms:
        if palm.crown_radius_m is None:
            continue
        if abs(palm.latitude) > 85:
            raise ImageryError("The map preview is unavailable beyond 85° latitude")
        x, y = project.transform(palm.longitude, palm.latitude)
        # Conservative Web Mercator envelope; actual selection uses metric AEQD circles.
        radius = palm.crown_radius_m / math.cos(math.radians(palm.latitude)) * 1.02
        x0, x1 = [math.floor((v + HALF_WORLD) / TILE_SPAN) for v in (x - radius, x + radius)]
        y0, y1 = [math.floor((HALF_WORLD - v) / TILE_SPAN) for v in (y + radius, y - radius)]
        if (x1 - x0 + 1) * (y1 - y0 + 1) > 256:
            raise ImageryError("This crown is too large for the map preview")
        tiles.update((tx, ty) for tx in range(x0, x1 + 1) for ty in range(y0, y1 + 1))
    if not tiles:
        raise ImageryError("Record a crown radius for at least one palm first")
    if len(tiles) > 256:
        raise ImageryError("This farm exceeds the local preview limit of 256 map tiles")
    return tiles


def fetch_tile(client: httpx.Client, x: int, y: int) -> np.ndarray:
    try:
        availability = client.get(f"{ENDPOINT}/tilemap/{ZOOM}/{y}/{x}/1/1")
        availability.raise_for_status()
        info = availability.json()
        if info.get("data") != [1]:
            raise ImageryError("Detailed map imagery is unavailable at one or more palm locations")
        response = client.get(f"{ENDPOINT}/tile/{ZOOM}/{y}/{x}")
        response.raise_for_status()
        with Image.open(io.BytesIO(response.content)) as image:
            if image.size != (256, 256):
                raise ImageryError("The imagery service returned an unexpected tile size")
            return np.asarray(image.convert("RGB"))
    except (httpx.HTTPError, OSError, ValueError) as exc:
        if isinstance(exc, ImageryError):
            raise
        raise ImageryError(
            "Map imagery could not be downloaded. "
            "Please retry when the imagery service is available."
        ) from exc


def build_rgb_acquisition(palms: list[PalmRecord], output: Path) -> AcquisitionManifest:
    tiles = crown_tiles(palms)
    min_x, max_x = min(x for x, _ in tiles), max(x for x, _ in tiles)
    min_y, max_y = min(y for _, y in tiles), max(y for _, y in tiles)
    width, height = (max_x - min_x + 1) * 256, (max_y - min_y + 1) * 256
    if width * height > 16_777_216:
        raise ImageryError("Palm locations are too widely spread for one local preview")
    raster_path = output / "rgb-source.tif"
    transform = from_origin(
        min_x * TILE_SPAN - HALF_WORLD, HALF_WORLD - min_y * TILE_SPAN, PIXEL_SIZE, PIXEL_SIZE
    )
    # Gaps remain zero with a zero quality mask; black photograph pixels remain valid.
    with rasterio.open(
        raster_path,
        "w",
        driver="GTiff",
        width=width,
        height=height,
        count=5,
        dtype="float32",
        crs="EPSG:3857",
        transform=transform,
        tiled=True,
        compress="deflate",
    ) as raster:
        with httpx.Client(
            timeout=20,
            follow_redirects=False,
            headers={"User-Agent": "PALM-Intelligence-local-preview/1.0"},
        ) as client:
            with ThreadPoolExecutor(max_workers=6) as pool:

                def fetch(tile):
                    return tile, fetch_tile(client, *tile)

                for (x, y), rgb in pool.map(fetch, sorted(tiles)):
                    bands = np.concatenate(
                        [proxy_bands(rgb), np.ones((1, 256, 256), dtype=np.float32)]
                    )
                    raster.write(
                        bands,
                        window=rasterio.windows.Window(
                            (x - min_x) * 256, (y - min_y) * 256, 256, 256
                        ),
                    )
        raster.descriptions = (
            "RGB R as NIR",
            "RGB B as Red",
            "RGB G as Green",
            "RGB (R+G)/2 as Red edge",
            "Tile coverage mask; not a cloud mask",
        )
    return AcquisitionManifest(
        name="Esri map · RGB preview",
        provider="Esri World Imagery · Vantor · Earthstar Geographics & GIS User Community",
        sensor="RGB basemap mosaic; sensor not supplied",
        acquired_at=None,
        source_kind="rgb_proxy",
        processing_level="normalized_rgb_proxy",
        native_resolution_m=None,
        calibration_reference=MAPPING,
        raster_path=str(raster_path.resolve()),
        bands={
            name: BandDefinition(index=index, scale=1, offset=0)
            for index, name in enumerate(["nir", "red", "green", "red_edge"], start=1)
        },
        quality_band=QualityBand(
            index=5,
            valid_values=[1],
            description="Tile availability only; no cloud or shadow screening",
        ),
    )
