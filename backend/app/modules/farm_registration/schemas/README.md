# Farm and Palm Registration: boundary schemas

**Status:** `records.py` defines registration import/record/map contracts and geographic validation.
Unknown fields are rejected. Crown radius and its source must be supplied together. Schemas export
into `contracts/`; `FarmRecord.revision` and `RegistrationUpdate.expected_revision` provide optimistic concurrency for edits; coordinate input uses WGS84 longitude/latitude order.

## Purpose

Define runtime-validated data at this module’s public boundary.

## What will be built here

- Request/response models and internal boundary types for this module.
- Explicit IDs, timestamps, provenance and quality fields where applicable.
- Compatibility with shared event schemas and example payloads.

## First implementation step

Translate the agreed module input/output examples into Pydantic schemas when implementation starts.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
