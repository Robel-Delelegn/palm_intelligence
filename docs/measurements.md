# Measurement method

The current app samples Esri RGB reference imagery, with unknown acquisition date and native resolution. It uses artificial channel substitutions to exercise the calculation workflow; these are not recovered infrared bands or validated health measurements.

| Input    | RGB substitution |
| -------- | ---------------- |
| NIR      | R / 255          |
| Red      | B / 255          |
| Green    | G / 255          |
| Red edge | (R + G) / 510    |

## Real imagery

The GeoTIFF path requires verified band numbers, native resolution, acquisition date, reflectance scale/offset, calibration reference and optional quality-mask codes. It expects calibrated products or documented linear conversion; it does not perform atmospheric correction. Changed source files require a new acquisition ID; processing verifies their hash.

## Extraction and calculation

Crown circles use a local metric projection and pixel-center inclusion. Covered, finite, unmasked pixels in the normalized range are eligible. Current engineering defaults require at least 3 valid pixels and 50% usable coverage; real imagery also has a native-resolution gate. Missing or insufficient data yields null values and a reason.

| Index | Per-pixel formula                                        |
| ----- | -------------------------------------------------------- |
| NDVI  | (NIR − Red) / (NIR + Red)                                |
| NDRE  | (NIR − Red edge) / (NIR + Red edge)                      |
| GNDVI | (NIR − Green) / (NIR + Green)                            |
| SAVI  | (1 + L) × (NIR − Red) / (NIR + Red + L), default L = 0.5 |

Displayed values are medians of valid pixel indices. Results also preserve mean, population standard deviation, range, sample count and calculation version. Nonfinite results and zero denominators are excluded.

Observations retain source identity, crown geometry, masks and pixel artifacts. Failed runs roll back and retain the previous successful result; geometry changes make saved values stale. Local processing is synchronous, limited to one run per process, 2,000 palms, 256 tiles and a 16-megapixel mosaic.

## Screening

Quality gates precede source-matched, versioned rules. The [RGB profile](../contracts/examples/rgb-screening-profile.json) contains demonstration cutoffs, not agronomic thresholds. Real multispectral profiles need separate evaluation against dated field evidence. Saved flag events retain rule evidence and experimental provenance; delivery and investigations are still unimplemented.

Formula references: [Esri](https://doc.esri.com/en/arcgis-pro/latest/help/analysis/raster-functions/band-arithmetic-function.html), [USGS SAVI](https://www.usgs.gov/landsat-missions/landsat-soil-adjusted-vegetation-index).
