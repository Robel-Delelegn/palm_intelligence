# Spectral Vegetation Analysis: public API

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Expose the validated public commands and queries for spectral vegetation analysis.

## What will be built here

- Thin route handlers with authorization and input/output validation.
- Call module services; keep domain logic out of HTTP handlers.
- Publish implemented operations through the shared OpenAPI contract.

## First implementation step

Define the first request, response and error examples with the module’s consumers.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
