# Satellite Image Processing: implementation

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Convert a georeferenced multispectral acquisition into traceable measurements for each registered crown.

## What will be built here

- Inspect metadata and explicitly map spectral bands, scale factors and offsets.
- Transform coordinates and select crown regions using distances in metres.
- Handle NoData, saturation, shadows and mixed pixels without filtering away genuine stress solely for low index values.
- Preserve aligned pixels, quality metrics and native-versus-display resolution.

## First implementation step

Implement the smallest public operation against fixture inputs, with infrastructure dependencies supplied through explicit interfaces.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
