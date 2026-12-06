# Module 3 — Spectral Vegetation Analysis

**Status:** planned module; this scaffold does not implement its behavior.

## Purpose

Calculate vegetation indicators deterministically from valid spectral measurements.

## Ownership

Index mathematics, aggregation, calculation provenance and NDVI/NDRE visualization layers.

This module owns its persistence and business rules. Consumers use its public services, HTTP operations where needed, and shared event contracts. It must not query or modify another module’s private tables.

## Inputs

- Aligned crown reflectance pixels, valid-pixel masks and quality information from Module 2.
- Palm/acquisition/observation IDs and index configuration.

## Outputs

- NDVI and NDRE, with GNDVI and SAVI as supporting indicators.
- Aggregation statistics, calculation-version metadata and index-layer artifact references.

## Implementation sequence

1. Implement index functions on correctly scaled reflectance.
2. Handle shared valid masks and zero denominators.
3. Calculate per pixel, then aggregate across the crown.
4. Persist results and generate visualization layers.

## Work independently

Use small in-memory reflectance arrays with known answers. Raster downloads and an LLM are unnecessary.

Agree on examples in [contracts/examples](../../../../contracts/examples/README.md) with the producer and consumer before implementing the boundary. Supply infrastructure and neighboring-module dependencies through replaceable interfaces.

## Verification focus

- Hand-calculated reference values and zero denominators.
- Invalid pixels and the distinction between aggregate-of-indices and index-of-aggregates.

## Completion criteria

Reference calculations match independently computed values and results retain observation lineage and quality information.

Before handoff, document actual startup/test commands, implemented operations and known limitations here. No runnable commands exist yet.

## Subfolders

- [api](api/README.md)
- [repositories](repositories/README.md)
- [schemas](schemas/README.md)
- [services](services/README.md)
- [tests](tests/README.md)
