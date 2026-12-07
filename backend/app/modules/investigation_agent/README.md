# Module 5 — AI Investigation

**Status:** to build. Turns a flagged palm into a saved investigation, requests farmer evidence, then records supported findings and a next action.

## Build here

1. Define case, evidence-request and finding schemas with the farmer interaction and frontend contributors.
2. Persist one case per source flag event. Read palm/measurement context through public interfaces and preserve observation dates and experimental provenance.
3. Request photos or observations, save the waiting state, and stop execution.
4. Resume the same case when matching evidence arrives. Handle retries and concurrent updates without duplicates.
5. Expose case reads for the frontend. Add validated tools, model and knowledge adapters after the workflow works with fakes.

Proposed flow: **opened → evaluating → awaiting farmer → evaluating → recommendation ready → resolved**. Also support inconclusive findings and specialist referral. Routes and schemas are not implemented yet.

## Boundaries

This module owns cases, requested evidence, findings and follow-ups. Module 6 owns uploaded media, message history and notifications. Agree on event payloads and the policy for later observations before integration; never read another module’s private tables.

Add schemas, persistence, services and workflow code here as needed; wire them through [main.py](../../main.py). Start with the existing [flag contract](../health_screening/schemas/records.py), fake context/model/evidence adapters and a temporary database. No AI account is needed for the initial workflow.

## Completion checks

A flag opens one case, restart preserves its waiting state, and submitted evidence resumes it. Duplicate events, wrong-case evidence and provider failures are handled. Findings cite their evidence and distinguish hypotheses from confirmed observations.

Put new tests in `backend/tests/` for automatic discovery. [Frontend guide](../../../../frontend/features/investigations/README.md) · [Setup and checks](../../../../docs/development.md)
