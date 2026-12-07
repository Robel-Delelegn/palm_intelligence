# Generated local outputs

**Status:** local analysis artifacts are written under `analysis/RUN_UUID/`: the RGB source GeoTIFF (for previews) and aligned per-crown NPZ arrays/masks. These are ignored by Git. Metadata and results live in the local database. See [processing details](../../backend/app/modules/satellite_processing/README.md).

## Purpose

Hold reproducible outputs from scientific and media processing.

## What will be built here

- Crown windows, masks, index rasters, previews and development extraction outputs.
- Files ignored by Git and linked to input IDs and processing versions.

## First implementation step

Write generated outputs here during local pipeline testing rather than mixing them with original imagery.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../README.md) for module ownership and the integration plan.
