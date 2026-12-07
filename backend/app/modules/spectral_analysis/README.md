# Module 3 — Spectral Vegetation Analysis

**Status:** working. Calculates and stores NDVI, NDRE, GNDVI and SAVI from aligned bands and a valid-pixel mask.

Values are medians of per-pixel indices. Missing bands or insufficient quality produce null values with reasons. Module 4 owns health interpretation.

## Remaining work

- Extend independent reference calculations for masks, invalid denominators and non-default SAVI settings.
- Compare imported crown results with a reproducible independent calculation.
- Add map-wide index layers later, once their processing and display contract is agreed.

Start with [indices.py](services/indices.py), [result schemas](schemas/records.py) and [persistence](repositories/sql.py). Use small NumPy arrays to work without imagery downloads or AI services. Calculation changes need versioning; results currently appear through the farm analysis API.

[Formulas and methodology](../../../../docs/measurements.md) · [Existing tests](../../../tests/test_measurements.py) · [Setup and checks](../../../../docs/development.md)
