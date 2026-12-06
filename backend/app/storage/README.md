# Object storage adapters

**Status:** planned structure; implementation will be added incrementally.

## Purpose

Provide shared access to raster and field-media files.

## What will be built here

- Local development storage and a selected S3-compatible or Supabase adapter.
- Authorized upload/download references and storage error handling.
- Domain modules retain ownership of the records referencing stored objects.

## First implementation step

Define a storage interface and a local adapter before choosing hosted infrastructure.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../README.md) for module ownership and the integration plan.
