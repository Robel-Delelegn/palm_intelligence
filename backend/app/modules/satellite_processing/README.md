# Module 2 — Satellite Image Processing

**Status:** working local prototype. Extracts palm-crown pixels from RGB map imagery or an imported calibrated multispectral GeoTIFF. Real delivered imagery still needs verification.

## Why this module exists

A satellite image covers soil, roads and many trees. The calculation module needs only the pixels belonging to each registered palm, with known bands and quality. This module turns a large image into traceable, usable palm observations.

## What to build next

- **Verified imagery intake:** validate delivered bands, calibration, native resolution, acquisition date and quality-mask interpretation. Incorrect metadata would make every downstream measurement unreliable.
- **Extraction quality checks:** extend controlled cases for crown edges, cloud/shadow masks, NoData and partial coverage, with known expected included pixels.
- **Background processing:** move long runs behind shared durable jobs, with progress and retry behavior agreed with the frontend. Preserve the previous successful result if a new run fails.

## How it connects

| Connection                                | Information exchanged                                                                                                 |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Module 1 → processing                     | Saved palm ID, coordinates and crown radius.                                                                          |
| Imagery adapter → processing              | Image bands, calibration, acquisition identity/date, native resolution and masks.                                     |
| Processing → Module 3                     | Aligned band arrays, a common valid-pixel mask, observation ID and quality decision.                                  |
| Processing → Modules 4/5 and palm details | Observation provenance and quality through the application’s saved analysis records; Module 5 consumption is planned. |

[analysis.py](../../analysis.py) coordinates registration, extraction, index calculation and persistence. GET/POST `/v1/farms/{farm_id}/analysis` reads or calculates farm measurements. Raw file paths enter through the operator import workflow, not public HTTP requests.

## Where to start and what proves it works

Start with [GeoTIFF intake](adapters/geotiff.py), [crown extraction](services/extraction.py) and [observation schemas](schemas/records.py). Use tiny synthetic rasters and mocked downloads; no purchased imagery is required for software tests.

Known pixels must produce the expected crown samples and quality result. Insufficient data must retain a reason instead of invented values. Real-data verification must additionally record the delivered calibration evidence.

[Measurement method](../../../../docs/measurements.md) · [Manifest template](../../../../contracts/examples/imagery-manifest.template.json) · [Existing tests](../../../tests/test_measurements.py) · [Setup and commands](../../../../docs/development.md)
