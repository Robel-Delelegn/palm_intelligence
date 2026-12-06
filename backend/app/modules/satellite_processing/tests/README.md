# Satellite Image Processing: module tests

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Allow this module’s owner to verify behavior without running the whole platform.

## What will be built here

- Known synthetic coordinates, calibration and band-order variations.
- NoData, edge-of-image crowns, insufficient pixels and reproducible extraction.
- Use a synthetic georeferenced raster with known pixel values and fixture palm records. Real imagery is an external input, not a prerequisite for module development.

## First implementation step

Write behavior-focused tests alongside the first implementation and use shared contract examples at the boundary.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
