# Module 2 — Satellite Image Processing

**Status:** implemented local MVP. Crown extraction supports an explicitly labelled RGB prototype and calibrated multispectral GeoTIFFs. It does not classify palm health.

This module owns acquisitions, source provenance, metric crown extraction, calibrated band pixels, quality decisions and pixel artifacts. Registration provides public palm records; Module 3 consumes aligned arrays and masks. The application composition layer in `app/analysis.py` coordinates the modules and their transaction. Modules never query each other's private tables.

## RGB prototype used by the farmer app

The **Calculate RGB preview** action reads Esri World Imagery at zoom 18, the same public basemap used by the map. It downloads only the tiles needed around the saved crown circles. Tile availability is checked before accepting an image, including HTTP 200 placeholder responses. The saved GeoTIFF preserves the actual fetched source for reproducibility.

Channel substitutions are deliberately artificial:

| Calculation input | RGB source, normalized to 0–1 |
|---|---|
| NIR | R / 255 |
| Red | B / 255 |
| Green | G / 255 |
| Red edge | (R + G) / 510 |

This is not infrared reconstruction, surface reflectance, a true vegetation index, or evidence of stress. Display brightness, color processing, soil and shadows influence every result. Negative preview values must not trigger health alerts. The basemap acquisition date and native sensor resolution remain unknown; the processing timestamp is separate. The source mask checks tile coverage only, not clouds or shadows. Results are marked `source_kind: rgb_proxy` and `processing_level: normalized_rgb_proxy` throughout the API/UI.

## Calibrated imagery path

From `backend/`, after `uv sync --locked --extra dev`:

```bash
uv run palm init-db
uv run palm import-imagery /absolute/path/to/acquisition.json
uv run palm process-farm FARM_UUID --acquisition ACQUISITION_UUID
# For RGB previews instead:
uv run palm process-farm FARM_UUID
```

The import prints the acquisition UUID. See [manifest template](../../../../contracts/examples/imagery-manifest.template.json) and [JSON Schema](../../../../contracts/examples/imagery-import.schema.json). Supply the actual local GeoTIFF, verified acquisition timestamp, native band resolution, explicit band numbers, reflectance scale/offset for each band, calibration reference and optional quality-mask band. Do not use a pansharpened display resolution as the native spectral resolution. This importer expects already calibrated products or a documented linear conversion; it does not perform atmospheric correction or guess vendor calibration. Re-import changed files under a new acquisition UUID; processing verifies SHA-256.

## Extraction and quality

- WGS84 locations are projected through a local azimuthal equidistant CRS so crown radii are metres, then transformed to the raster CRS. Pixel centers determine circle membership.
- Common valid pixels must be covered, finite, unmasked, and within normalized 0–1 values after scaling. Provider invalid DN values and optional QA codes are excluded. No low-index threshold masks away potential stress.
- A minimum of 3 valid pixels and 50% usable crown coverage are required. These are explicit engineering defaults, not agronomic validation. Native resolution also gates real spectral measurements; resampled pixels are not treated as extra independent evidence.
- Missing radius, too few pixels, coarse resolution, or missing bands produce reasons and null index values, never guessed numbers. Partial coverage is retained as a warning.
- A source GeoTIFF (RGB mode), per-crown NPZ arrays, masks and raster windows are kept under `data/processed/analysis/RUN_UUID/`. SQL stores observations and provenance. Files are ignored by Git. `PALM_IMAGERY_DIRECTORY` overrides the artifact directory.
- Failed runs roll back SQL and remove their own artifacts. A changed palm position/radius marks saved results stale. Adding a palm leaves it without measurements until the next run.

## API and operational scope

GET `/v1/farms/{farm_id}/analysis` returns the latest completed run with per-palm quality, values and stale flags. POST to the same route accepts `{ "source": "rgb_preview" }` or `{ "source": "acquisition", "acquisition_id": "UUID" }`; optional `soil_adjustment_l` defaults to 0.5. Input paths are CLI-only, never accepted over HTTP. A failed calculation preserves the last completed run.

Local synchronous processing is limited to one run per server process, 2,000 palms, 256 tiles, and a 16-megapixel mosaic. Run the development server as a single worker. Durable background jobs, distributed locks, per-user access control, source catalog selection, automatic cloud masking, registration refinement and retention policies remain future work. `init-db` must be rerun when installing this slice to create its additive tables.

## Verification and independent work

Run `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 uv run pytest -q tests/test_measurements.py` from `backend/`. Tests use known rasters, shuffled/scaled bands, actual metric circles, missing/NoData/coarse imagery, controlled RGB tiles, rollback and stale geometry. Network downloads are mocked in automated tests; the live farmer app has also been checked with Esri imagery.

Raster handling follows [Rasterio windowed reads](https://rasterio.readthedocs.io/en/stable/topics/windowed-rw.html) and [dataset masks](https://rasterio.readthedocs.io/en/stable/topics/masks.html).
