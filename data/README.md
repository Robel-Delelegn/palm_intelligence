# Local data workspace

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Separate safe shared examples from private or generated working data.

## What will be built here

- samples and synthetic contain only approved small examples or generation recipes.
- raw, processed and uploads are ignored by Git except their README files.
- Large generated rasters and media remain local or in configured object storage.

## First implementation step

Create small synthetic inputs first; record origin, acquisition/capture time and whether every example is simulated.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../README.md) for module ownership and the integration plan.

## Subfolders

- [processed](processed/README.md)
- [raw](raw/README.md)
- [samples](samples/README.md)
- [synthetic](synthetic/README.md)
- [uploads](uploads/README.md)
