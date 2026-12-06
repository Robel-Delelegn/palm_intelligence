# Synthetic data definitions

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Describe controlled test scenes whose expected behavior is known.

## What will be built here

- Small scenario definitions and expected results.
- Recipes for normal/anomalous crowns, NoData, calibration and mixed-pixel cases.
- Generated large binaries go to ignored working directories.

## First implementation step

Define an eight-band georeferenced scene and known palm positions for the generator in scripts/generate_data.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../README.md) for module ownership and the integration plan.
