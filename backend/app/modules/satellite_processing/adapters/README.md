# Satellite product adapters

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Translate provider-specific delivery formats into the module’s explicit raster and metadata interface.

## What will be built here

- GeoTIFF reader and metadata mapping.
- Band identification, scale/offset parsing and product capability checks.
- Synthetic test adapter and future provider-specific adapters.

## First implementation step

Inspect the delivered product metadata before assuming band order, calibration or native spectral resolution.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
