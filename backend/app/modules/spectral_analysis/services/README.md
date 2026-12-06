# Spectral Vegetation Analysis: implementation

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Calculate vegetation indicators deterministically from valid spectral measurements.

## What will be built here

- Implement index functions on correctly scaled reflectance.
- Handle shared valid masks and zero denominators.
- Calculate per pixel, then aggregate across the crown.
- Persist results and generate visualization layers.

## First implementation step

Implement the smallest public operation against fixture inputs, with infrastructure dependencies supplied through explicit interfaces.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
