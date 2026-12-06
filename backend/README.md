# Python backend

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Host the scientific modules, investigation workflow and farmer-facing API.

## What will be built here

- A FastAPI application assembled from six independently testable modules.
- Separate job execution for raster processing and event-triggered agent work when implemented.
- Shared database, storage, authentication and observability infrastructure.

## First implementation step

Create the application bootstrap and module interfaces after agreeing on contracts; dependency versions and runtime setup remain to be selected.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../README.md) for module ownership and the integration plan.

## Subfolders

- [app](app/README.md)
- [tests](tests/README.md)
