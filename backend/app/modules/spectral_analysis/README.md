# Module 3 — Spectral Vegetation Analysis

**Status:** deterministic NDVI, NDRE, GNDVI and SAVI calculations and persistence are implemented. Health interpretation belongs to Module 4; map-wide index layers remain optional future work.

The service takes aligned NumPy band arrays, a common valid-pixel mask, an observation UUID and an extraction quality decision. It has no raster download, registration, SQL or AI dependency. Shared finite summaries live in `app/core/statistics.py`. The SQL adapter owns `spectral_indices`; the application composition layer commits results with their observations.

| Index | Per-pixel formula                                        |
| ----- | -------------------------------------------------------- |
| NDVI  | (NIR − Red) / (NIR + Red)                                |
| NDRE  | (NIR − Red edge) / (NIR + Red edge)                      |
| GNDVI | (NIR − Green) / (NIR + Green)                            |
| SAVI  | (1 + L) × (NIR − Red) / (NIR + Red + L), default L = 0.5 |

The displayed value is the **median of per-pixel indices**, not the ratio of band averages. Each result also keeps mean, population standard deviation, range, valid sample count, formula, aggregation method and calculation version. Nonfinite pixels and zero denominators are excluded. Missing bands or insufficient crown quality yield `null` statistics and a reason. No health thresholds are applied.

In the current RGB starter, the same equations operate on deliberately substituted channels. The enclosing acquisition identifies `rgb_proxy`; every number is an **RGB preview**, not a true spectral vegetation index. See [Module 2](../satellite_processing/README.md) for the exact mapping. Module 4 may use them with its explicitly experimental RGB profile; calibrated agricultural profiles must not consume them. Actual calibrated imagery uses the same interface and different acquisition provenance without changing the maths.

Sources: [Esri band arithmetic reference](https://doc.esri.com/en/arcgis-pro/latest/help/analysis/raster-functions/band-arithmetic-function.html), [USGS SAVI definition](https://www.usgs.gov/landsat-missions/landsat-soil-adjusted-vegetation-index).

## Work independently and verify

Use small NumPy arrays with hand-computed reference results. From `backend/`: `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 uv run pytest -q tests/test_measurements.py`. Coverage includes aggregate-of-indices behavior, masks, missing bands, zero denominators, RGB mapping and durable lineage. Formula changes must receive a new calculation version and coordinated contract regeneration.

## Remaining work

[Contributor start guide](../../../../docs/contributing/README.md) · [Backend setup](../../../README.md)

### Extend numerical reference cases · suggested starting point

- [ ] Add independent, hand-calculated reference vectors for each existing formula, including mixed valid/invalid pixels and non-default SAVI L.
- [ ] Check per-index valid counts when a denominator excludes pixels; the displayed median must remain the median of pixel indices.
- [ ] Test that missing bands and a failed quality decision withhold values with reasons.
- [ ] Document expected values and tolerances so another contributor can reproduce them without network or imagery access.

**Done when:** reference cases agree with the implementation and an incorrect formula, mask or aggregation order would fail a test. Extend existing coverage rather than duplicating it. Do not change formulas merely to make prototype numbers look healthier.

### Numerical validation report for an imported acquisition

Create a reproducible comparison of selected stored crown results against a documented independent calculation. Include observation/source IDs, masks, calibration, formula/version and tolerances. Coordinate inputs with the satellite processing contributor; use synthetic inputs until a verified acquisition is available. This verifies computation, not agricultural thresholds.

### Index map layers · optional after the first case/evidence loop

Agree on an artifact/layer contract before adding map-wide rasters or tiles. Define source extent, CRS, index range, NoData, calculation version and acquisition lineage; coordinate processing/storage with Module 2 and rendering with the frontend. Keep this out of the first investigation PR.

## Files and public boundary

- [services/indices.py](services/indices.py): pure `calculate_indices(observation_id, reflectance, valid, quality_sufficient=..., soil_adjustment_l=...)` operation.
- [schemas/records.py](schemas/records.py): `IndexValue` and `IndexResult`.
- [repositories/sql.py](repositories/sql.py): module-owned result persistence.
- [Shared statistics](../../core/statistics.py): finite numeric summaries.
- [Application composition](../../analysis.py): persistence transaction and linkage to observations.

Module 2 owns calibration and extraction. Module 3 owns index math and summaries. Module 4 owns thresholds and priorities. There is no standalone Module 3 HTTP API; results are currently returned through the farm analysis endpoint. Do not add a separate endpoint unless a consumer needs it.

Use small arrays and a known mask to work independently. Put new tests in `backend/tests/test_measurements.py` or another discovered `backend/tests/test_*.py`. A behavioral math change requires calculation-version review and regenerated contracts when schemas change. Include the reference input/output and check command in the handoff.
