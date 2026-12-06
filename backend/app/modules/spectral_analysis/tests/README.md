# Spectral Vegetation Analysis: module tests

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Allow this module’s owner to verify behavior without running the whole platform.

## What will be built here

- Hand-calculated reference values and zero denominators.
- Invalid pixels and the distinction between aggregate-of-indices and index-of-aggregates.
- Use small in-memory reflectance arrays with known answers. Raster downloads and an LLM are unnecessary.

## First implementation step

Write behavior-focused tests alongside the first implementation and use shared contract examples at the boundary.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
