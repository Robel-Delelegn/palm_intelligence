# Module 5 — AI Investigation

**Status:** to build. No case API, workflow, database tables or model adapter exists yet. The operations below describe the intended implementation.

## Why this module exists

A screening flag says “inspect this palm”; it cannot explain the cause or decide what evidence is needed. This module manages the investigation: it gathers context, asks targeted questions, evaluates new evidence and records a supported next action.

For example, a flagged palm may need a clear crown photo and a farmer observation. The case waits for that evidence, then records a finding, asks for more information or recommends specialist inspection. It must not turn an RGB flag into a confirmed diagnosis.

## What to build

1. **Saved cases:** accept the existing flag event and create one case linked to its farm, palm, observation and rule profile. Retrying the same event must reuse the case. Store state, revision and timestamps.
2. **Context and evidence requests:** read palm details and measurements through public interfaces. Create a saved request specifying which photos or observations would help, and make it available to Module 6 and the UI.
3. **Pause and resume:** save “awaiting farmer” and stop execution. Matching evidence or a new message starts a bounded job for that same case; duplicate/concurrent updates must be handled safely.
4. **Findings and follow-up:** save observations, hypotheses, evidence references, limitations and a next action. Support insufficient evidence and specialist referral. Expose case/history reads for the frontend.
5. **AI and knowledge integration:** first prove the workflow with a fake investigator, then add replaceable model/retrieval adapters and validated, case-scoped tools. Record tool outcomes and keep retries bounded.

Proposed flow: **opened → evaluating → awaiting farmer → evaluating → recommendation ready → resolved**. Inconclusive and specialist-needed outcomes must also be possible; agree on final state names with consumers.

## How it connects

| Source or consumer                   | Shared information and responsibility                                                                                                                                                   |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Module 4 → investigation             | Existing [flag event](../../../../contracts/events/palm-flagged.schema.json), including source observation, rule evidence and experimental provenance. Shared delivery is still needed. |
| Modules 1–3 → investigation          | Palm identity, current geometry, measurement quality and acquisition context through injected public readers.                                                                           |
| Investigation → Module 6             | Proposed request/reply/follow-up records linked to case, palm and farm. Module 6 stores message history and delivers notifications.                                                     |
| Module 6 → investigation             | Proposed evidence/message events identifying the case, request and saved evidence/message. Retrieve media through an evidence reader.                                                   |
| Investigation → frontend             | Proposed case details, status, outstanding requests and findings. HTTP routes must be agreed and exported when implemented.                                                             |
| Knowledge collection → investigation | Reviewed source passages with citation metadata for supported guidance.                                                                                                                 |

This module owns cases, request definitions and conclusions. Module 6 owns submitted media, messages and notifications. Preserve acquisition, capture and submission dates separately; a recent photo cannot establish a historical condition. Agree on whether a later observation opens a new case or continues an existing one.

## Where to start and what proves it works

Add schemas, persistence, services and workflow code here as needed; connect them in [main.py](../../main.py). Start with a fixture flag, fake palm/measurement/evidence readers and a fake model returning one photo request. This lets implementation proceed without other new modules or AI credentials.

The first complete result is: **one flag → one saved case/request → restart → submitted photo → saved finding or next request**. Test duplicate events, wrong-case evidence, missing context and provider failure. Put tests in `backend/tests/`; share example records in `contracts/examples/` with the frontend and Module 6 contributors.

[Investigation UI](../../../../frontend/features/investigations/README.md) · [Module 6](../farmer_interaction/README.md) · [Setup and checks](../../../../docs/development.md)
