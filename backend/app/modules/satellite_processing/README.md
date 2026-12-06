# Module 2 — Satellite Image Processing

**Status:** planned module; this scaffold does not implement its behavior.

## Purpose

Convert a georeferenced multispectral acquisition into traceable measurements for each registered crown.

## Ownership

Acquisition metadata, crown extraction, reflectance conversion, observation quality and source provenance.

This module owns its persistence and business rules. Consumers use its public services, HTTP operations where needed, and shared event contracts. It must not query or modify another module’s private tables.

## Inputs

- GeoTIFF, provider metadata, acquisition date and calibration information.
- Registered palm coordinates and crown dimensions from Module 1.

## Outputs

- Acquisition and per-palm spectral-observation records.
- References to aligned valid pixel arrays, crown masks/previews and data-quality results.

## Implementation sequence

1. Inspect metadata and explicitly map spectral bands, scale factors and offsets.
2. Transform coordinates and select crown regions using distances in metres.
3. Handle NoData, saturation, shadows and mixed pixels without filtering away genuine stress solely for low index values.
4. Preserve aligned pixels, quality metrics and native-versus-display resolution.

## Work independently

Use a synthetic georeferenced raster with known pixel values and fixture palm records. Real imagery is an external input, not a prerequisite for module development.

Agree on examples in [contracts/examples](../../../../contracts/examples/README.md) with the producer and consumer before implementing the boundary. Supply infrastructure and neighboring-module dependencies through replaceable interfaces.

## Verification focus

- Known synthetic coordinates, calibration and band-order variations.
- NoData, edge-of-image crowns, insufficient pixels and reproducible extraction.

## Completion criteria

A suitable raster and palm list produce reproducible crown observations or an explicit insufficient-data result.

Before handoff, document actual startup/test commands, implemented operations and known limitations here. No runnable commands exist yet.

## Subfolders

- [adapters](adapters/README.md)
- [api](api/README.md)
- [repositories](repositories/README.md)
- [schemas](schemas/README.md)
- [services](services/README.md)
- [tests](tests/README.md)
