# Shared module contracts

**Status:** registration, imagery/index analysis, screening profiles/results and `palm.flagged` contracts are implemented. Case, evidence, message and notification contracts remain to be agreed by their producers/consumers.

## Available contracts

- `http/openapi.json`: generated registration, farm-analysis and screening API definitions.
- `examples/farm-import.schema.json`: generated version 1.0 import schema.
- `examples/synthetic-farm.json`: fictional farm with five palms for independent development.
- `examples/imagery-import.schema.json`: calibrated acquisition intake contract.
- `examples/screening-profile.schema.json` and `examples/rgb-screening-profile.json`: profile schema and experimental RGB rules.
- `events/palm-flagged.schema.json`: durable screening-to-investigation event shape.

Generate with `uv run palm export-contracts ../contracts` from `backend/`. Contract tests fail
if committed definitions differ from runtime schemas. Schema changes need coordination with consumers.
IDs are UUIDs; human-readable labels such as P001 are separate.

## Purpose

Give independently developed modules and the frontend a common, versioned integration agreement.

## What will be built here

- HTTP API definitions, event schemas and safe example payloads.
- Stable identifiers, acquisition/observation dates, provenance, quality states and consistent errors.
- OpenAPI generated from implemented API schemas; event schemas maintained here and checked against runtime validation.
- Changes coordinated with consumers, with compatibility checked in root tests/contracts.

## First implementation step

Agree on palm, acquisition, observation, screening result, investigation, evidence request and evidence payloads before building their producers and consumers.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../README.md) for module ownership and the integration plan.

## Subfolders

- [events](events/README.md)
- [examples](examples/README.md)
- [http](http/README.md)

For the next contracts, coordinate the investigation, farmer interaction and frontend contributors using the [contributor guide](../docs/contributing/README.md). Add synthetic examples first; keep proposed shapes clearly marked until runtime schemas and routes exist.
