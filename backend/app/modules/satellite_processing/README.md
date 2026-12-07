# Module 2 — Satellite Image Processing

**Status:** implemented local MVP. Crown extraction supports an explicitly labelled RGB prototype and calibrated multispectral GeoTIFFs. It does not classify palm health.

This module owns acquisitions, source provenance, metric crown extraction, calibrated band pixels, quality decisions and pixel artifacts. Registration provides public palm records; Module 3 consumes aligned arrays and masks. The application composition layer in `app/analysis.py` coordinates the modules and their transaction. Modules never query each other's private tables.

## RGB prototype used by the farmer app

The **Calculate measurements** / **Recalculate** action reads Esri World Imagery at zoom 18, the same public basemap used by the map. It downloads only the tiles needed around the saved crown circles. Tile availability is checked before accepting an image, including HTTP 200 placeholder responses. The saved GeoTIFF preserves the actual fetched source for reproducibility.

Channel substitutions are deliberately artificial:

| Calculation input | RGB source, normalized to 0–1 |
| ----------------- | ----------------------------- |
| NIR               | R / 255                       |
| Red               | B / 255                       |
| Green             | G / 255                       |
| Red edge          | (R + G) / 510                 |

This is not infrared reconstruction, surface reflectance, a true vegetation index, or evidence of stress. Display brightness, color processing, soil and shadows influence every result. These values may exercise the explicitly experimental RGB screening workflow, but cannot justify real health alerts. The basemap acquisition date and native sensor resolution remain unknown; the processing timestamp is separate. The source mask checks tile coverage only, not clouds or shadows. Results are marked `source_kind: rgb_proxy` and `processing_level: normalized_rgb_proxy` throughout the API/UI.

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

## Remaining work

[Contributor start guide](../../../../docs/contributing/README.md) · [Backend setup](../../../README.md)

### Verified acquisition intake and QA fixtures · suggested starting point

- [ ] Add a tiny synthetic GeoTIFF/manifest case with known band scales, offsets and quality-mask codes; assert the exact included/excluded crown pixels.
- [ ] Add clear validation failures for unsupported delivered metadata rather than guessing calibration or band order. Extend the existing manifest/import path; do not build a competing importer.
- [ ] When real imagery is delivered, document verified bands, native resolution, acquisition date, calibration reference and mask interpretation. Keep the actual imagery outside Git.
- [ ] Demonstrate a source-matched acquisition flowing through existing extraction and index contracts.

**Done when:** the synthetic case is reproducible offline, invalid metadata fails clearly, and the real-data checklist records evidence or names the still-missing delivery inputs. Synthetic fixture correctness does not count as real-data verification.

### Alignment and extraction quality evaluation

- [ ] Build controlled cases for crown-edge pixels, partial raster coverage, NoData and cloud/shadow masks.
- [ ] Compare known geometric inclusion against extraction output; report coverage and effective native pixels.
- [ ] Define any changed quality policy with explicit versioning and coordinate with Modules 3 and 4 before changing what passes.

**Done when:** test masks/coordinates reproduce expected samples and explain withheld values; resampling never creates false claims of additional native-resolution evidence.

### Background processing adapter · coordinate with the event-delivery contributor

Move long-running raster work behind the agreed durable job interface while preserving saved-run atomicity, artifact cleanup and the previous successful result on failure. Add progress/status only after its contract is agreed with the frontend. Keep the synchronous local path usable until the replacement is tested. This is an integration task, not a second queue implementation.

## Code ownership and handoff

Start with [adapters/geotiff.py](adapters/geotiff.py), [services/extraction.py](services/extraction.py), [schemas/records.py](schemas/records.py) and [repositories/sql.py](repositories/sql.py). [app/analysis.py](../../analysis.py) composes registration, extraction and index calculation; coordinate edits there. [adapters/rgb_map.py](adapters/rgb_map.py) remains the prototype source adapter.

Module 1 supplies saved crown geometry. This module supplies aligned band arrays, a common valid mask and `SpectralObservation` provenance to Module 3. Keep diagnosis/rule thresholds in Module 4. Unit work uses small arrays/rasters and mocked tile requests; purchased imagery is only a prerequisite for real-data acquisition verification.

Add focused cases to `backend/tests/test_measurements.py` or another discovered `backend/tests/test_*.py`. A handoff includes a safe manifest/fixture, expected quality output, actual check commands and any source restrictions. Do not replace the RGB prototype with unexplained fake infrared data.
