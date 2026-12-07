# Investigation detail

**Status:** to build. Its backend is [Module 5](../../../backend/app/modules/investigation_agent/README.md); the case endpoints exist (`GET /v1/farms/{farm_id}/cases`, `GET /v1/cases/{case_id}`, evidence, resume and resolve). See the [example case](../../../contracts/examples/investigation-case.example.json).

## Why this feature exists

A flagged palm needs an understandable next step. This view explains the investigation’s current state, what is known and what the farmer should do next.

## What to build

- A case view with farm/palm identity, screening reason, status, findings and outstanding requests.
- A clear action for each photo/observation request, plus links to conversation and saved evidence.
- Waiting, evaluating, recommendation-ready, inconclusive and specialist-needed presentations based on the agreed backend states.
- Loading, no-case, stale-context and failed-read states, with retry and predictable back navigation.

## How it connects

Open from [palm details](../palms/README.md), the screening queue or a notification using an explicit case reference. Read case/request/finding records from Module 5. An evidence action passes farm, palm, case and request IDs to the [photo flow](../evidence/README.md); conversation links carry that same case context.

Agree on a shared case fixture and replaceable reader with the backend contributor before building components. Keep hypotheses distinct from supported findings; the UI does not run the investigator.

**Completion:** the correct saved case reopens after reload, every request reaches its own evidence flow, and all supported states work on desktop, mobile and keyboard. Fixture-based UI work can start before the backend; persistence is verified at integration.

[Setup and checks](../../../docs/development.md)
