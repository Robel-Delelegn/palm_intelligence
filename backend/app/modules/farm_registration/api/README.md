# Farm and Palm Registration: public API

**Status:** `routes.py` implements GET `/v1/farms`, `/v1/farms/{farm_id}`, `/v1/farms/{farm_id}/palms`
and `/v1/farms/{farm_id}/map`. Lists are paginated. Missing farms return 404; invalid IDs/parameters
return 422. POST `/v1/farms` creates a non-synthetic registration using the versioned `FarmImport` contract. PUT `/v1/farms/{farm_id}/registration` accepts `{expected_revision, registration}`; stale edits or identity conflicts return 409 without partial writes. Unknown farms return 404. Authentication remains planned; these endpoints are local-only.

## Purpose

Expose the validated public commands and queries for farm and palm registration.

## What will be built here

- Thin route handlers with authorization and input/output validation.
- Call module services; keep domain logic out of HTTP handlers.
- Publish implemented operations through the shared OpenAPI contract.

## First implementation step

Define the first request, response and error examples with the module’s consumers.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../../../../README.md) for module ownership and the integration plan.
