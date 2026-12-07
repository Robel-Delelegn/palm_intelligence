# Module 3 — Spectral Vegetation Analysis

**Status:** working. Calculates and stores NDVI, NDRE, GNDVI and SAVI with sample statistics and calculation provenance.

## Why this module exists

Image pixels need to become consistent measurements before they can be compared or screened. This module provides reproducible mathematics: the same valid input pixels should produce the same indices regardless of the imagery provider or UI.

## What to build next

- **Independent reference cases:** extend hand-calculated examples for masks, invalid denominators and non-default SAVI settings, so numerical errors are detectable.
- **Acquisition validation:** compare selected stored crown values against an independent calculation, recording the source, masks and tolerances.
- **Index map layers, later:** agree on raster/layer format, extent and provenance with processing and frontend contributors before adding spatial overlays.

## How it connects

| Connection                   | Information exchanged                                                                   |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| Module 2 → analysis          | Aligned band arrays, valid-pixel mask, observation ID and extraction quality.           |
| Analysis → Module 4          | Index values, valid counts and calculation version, linked to the original observation. |
| Analysis → palm details      | Saved measurement summaries through the farm analysis API.                              |
| Analysis → Module 5, planned | Numerical evidence for a case, read through the application’s analysis service.         |

Displayed values are medians of per-pixel indices. Missing bands or failed quality checks produce null values with reasons. Module 2 owns calibration; Module 4 owns thresholds. There is no separate Module 3 HTTP endpoint: [analysis.py](../../analysis.py) combines and saves processing results.

## Where to start and what proves it works

Start with [indices.py](services/indices.py), [result schemas](schemas/records.py) and [persistence](repositories/sql.py). Small NumPy arrays let you work without downloads or other modules running.

Reference cases must catch an incorrect formula, mask or aggregation order. Version behavioral calculation changes and preserve observation identity. Numerical correctness alone does not validate agricultural thresholds.

[Formulas and method](../../../../docs/measurements.md) · [Existing tests](../../../tests/test_measurements.py) · [Setup and checks](../../../../docs/development.md)
