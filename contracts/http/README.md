# HTTP API contracts

**Status:** `openapi.json` exports registration create/update/read endpoints and the health check.
Generate with `uv run palm export-contracts ../contracts` from `backend/`.
The runtime API serves `/openapi.json` and `/docs`. Authentication remains planned; the API is local-only. Create uses `FarmImport`; updates use `RegistrationUpdate` with an expected revision. Revision conflicts return 409.

## Purpose

Describe frontend-to-backend and public backend operations.

## What will be built here

- An OpenAPI export once the FastAPI routes exist; implementation schemas are the generation source.
- Initial operation and request/response examples agreed before coding.
- Versioning and common errors, pagination and authorization requirements.

## First implementation step

Agree on registration, observation/screening reads, case reads and evidence-submission operations. Do not maintain two independent copies of the OpenAPI definition.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../README.md) for module ownership and the integration plan.

GET/POST `/v1/farms/{farm_id}/analysis` load or calculate acquisition-linked palm measurements. `FarmAnalysis` includes source kind, observation quality, index summaries and stale geometry flags. Clients must label `rgb_proxy` results as RGB previews and must never interpret them as health diagnoses.

Screening is available at GET/POST `/v1/farms/{farm_id}/screening`. GET returns saved, freshness-checked results; POST evaluates existing observations with an imported profile ID/version. All screening response and rule-evidence types are generated in the frontend.
