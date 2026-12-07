# Contract compatibility checks

**Status:** `test_registration_contracts.py` checks exported OpenAPI/JSON Schema against runtime
definitions and validates the shared synthetic fixture. Run through the backend pytest command.

## Purpose

Detect disagreements between producers, consumers and shared examples.

## What will be built here

- HTTP export and example validation, event-schema validation and frontend type compatibility.
- Checks for IDs, required provenance, quality states and schema versions.

## First implementation step

Validate the shared flagged-palm and evidence-submitted examples against their implemented schemas.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../README.md) for module ownership and the integration plan.
