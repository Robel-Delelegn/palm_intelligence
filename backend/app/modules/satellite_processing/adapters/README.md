# Adapters

`rgb_map.py` fetches fixed-endpoint Esri RGB tiles and produces an explicitly labelled proxy raster. `geotiff.py` inspects local GeoTIFFs with explicit calibration metadata and hashes the source. Neither guesses true spectral bands. New providers should return the public acquisition contract.

See the [module overview](../README.md) for setup, ownership and remaining work.
