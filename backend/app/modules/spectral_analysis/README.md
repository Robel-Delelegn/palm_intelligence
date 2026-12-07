# Module 3 — Spectral Vegetation Analysis

**Status:** deterministic NDVI, NDRE, GNDVI and SAVI calculations and persistence are implemented. Health interpretation and map-wide index layers remain planned.

The service takes aligned NumPy band arrays, a common valid-pixel mask, an observation UUID and an extraction quality decision. It has no raster download, registration, SQL or AI dependency. Shared finite summaries live in `app/core/statistics.py`. The SQL adapter owns `spectral_indices`; the application composition layer commits results with their observations.

| Index | Per-pixel formula |
|---|---|
| NDVI | (NIR − Red) / (NIR + Red) |
| NDRE | (NIR − Red edge) / (NIR + Red edge) |
| GNDVI | (NIR − Green) / (NIR + Green) |
| SAVI | (1 + L) × (NIR − Red) / (NIR + Red + L), default L = 0.5 |

The displayed value is the **median of per-pixel indices**, not the ratio of band averages. Each result also keeps mean, population standard deviation, range, valid sample count, formula, aggregation method and calculation version. Nonfinite pixels and zero denominators are excluded. Missing bands or insufficient crown quality yield `null` statistics and a reason. No health thresholds are applied.

In the current RGB starter, the same equations operate on deliberately substituted channels. The enclosing acquisition identifies `rgb_proxy`; every number is an **RGB preview**, not a true spectral vegetation index. See [Module 2](../satellite_processing/README.md) for the exact mapping. Never feed these previews into real health screening. Actual calibrated imagery uses the same interface and different acquisition provenance without changing the maths.

Sources: [Esri band arithmetic reference](https://doc.esri.com/en/arcgis-pro/latest/help/analysis/raster-functions/band-arithmetic-function.html), [USGS SAVI definition](https://www.usgs.gov/landsat-missions/landsat-soil-adjusted-vegetation-index).

## Work independently and verify

Use small NumPy arrays with hand-computed reference results. From `backend/`: `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 uv run pytest -q tests/test_measurements.py`. Coverage includes aggregate-of-indices behavior, masks, missing bands, zero denominators, RGB mapping and durable lineage. Formula changes must receive a new calculation version and coordinated contract regeneration.

Next: index map artifacts and validated screening integration. These are separate from the implemented crown statistics; no diagnosis exists yet.
