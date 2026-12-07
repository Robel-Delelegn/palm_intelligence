# Module 2 — Satellite Image Processing

**Status:** working local prototype. Extracts calibrated band pixels and quality information for registered palm crowns. Supports RGB map imagery and a multispectral GeoTIFF import path.

## Remaining work

- Verify delivered imagery metadata: bands, calibration, native resolution, acquisition date and quality masks.
- Extend controlled extraction cases for crown edges, clouds, NoData and partial coverage.
- Move long runs behind shared background processing while preserving rollback and saved results.

Start with [GeoTIFF intake](adapters/geotiff.py), [crown extraction](services/extraction.py) and [observation schemas](schemas/records.py). [analysis.py](../../analysis.py) connects registration, extraction and index calculation.

Module 1 supplies crown geometry; Module 3 receives aligned arrays and masks. Use tiny synthetic rasters and mocked downloads to work independently. A handoff should include known expected pixels and quality results; real-data verification requires delivered imagery.

[Measurement method and limits](../../../../docs/measurements.md) · [Manifest template](../../../../contracts/examples/imagery-manifest.template.json) · [Existing tests](../../../tests/test_measurements.py) · [Setup and commands](../../../../docs/development.md)
