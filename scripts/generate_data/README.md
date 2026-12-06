# Synthetic-data generators

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Produce deterministic test inputs with known ground truth for software checks.

## What will be built here

- Eight-band GeoTIFF generator with a CRS, transform and explicit band calibration.
- Known palm coordinates, anomalous/normal scenarios, NoData and mixed pixels.
- Seeded generation using definitions in data/synthetic.

## First implementation step

Generate a small raster plus metadata and expected extraction/index results; clearly label all outputs synthetic.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../README.md) for module ownership and the integration plan.
