# Module 5 — AI Investigation

**Status:** case workflow and a bounded OpenAI tool loop implemented. The investigator reads photos and farmer messages, can inspect image regions, retrieve saved measurement history, review past answers, and return a validated question, finding, escalation or conversation reply. A backend API key is required; live model quality still needs evaluation with real farm photos. Knowledge retrieval and durable background jobs remain to build.

## Why this module exists

A screening flag says “inspect this palm”; it cannot explain the cause or decide what evidence is needed. This module manages the investigation: it gathers context, asks targeted questions, evaluates new evidence and records a supported next action.

For example, a flagged palm may need a clear crown photo and a farmer observation. The case waits for that evidence, then records a finding or asks for the specific missing information. It keeps the investigation here instead of referring the farmer elsewhere. It must not turn an RGB flag into a confirmed diagnosis: every finding is stored with `confirmed: false`, hypotheses are labelled unconfirmed and limitations are recorded.

## How it works

```
flag ─► opened ─► evaluating ─► awaiting_farmer ──(evidence)──► evaluating ─► recommendation_ready ─► resolved
                                      │                                   ├─► inconclusive ─────────────► resolved
                                      └─────────(resolve)──► resolved     └─► specialist_needed ────────► resolved
```

- **One case per flag.** Each `palm.flagged` event is linked to exactly one case; delivering it again returns the same case. A new flag for a palm with an unresolved case (including `specialist_needed`) is attached to that case; once the case is resolved, the next flag opens a new one.
- **Flags never mix.** Each flag is kept as its own snapshot in `flags`: event, observation, screening run, profile (ID, version, fingerprint, experimental), status, rule evidence and the context read for that flag. A newer flag adds a snapshot instead of overwriting fields, and the newest by flag time is the case's current basis (`current_flag`); a late-delivered older flag is kept for the record but never becomes current. Every finding stores the `flag_event_id` it reasoned from.
- **Context is the screened measurement.** Context is read for the flag's own `observation_id` through `AnalysisService.observation`, never the farm's latest run, so reprocessing cannot change what a case says was measured. If the reader cannot return that exact observation, the measurement is recorded as missing rather than substituted.
- **Pause and resume.** "Awaiting farmer" is a saved state, not a running process. Evidence submitted after a restart resumes the same case.
- **Safe retries.** Evidence carries a sender-chosen `submission_id`. Repeating the identical submission returns the stored case without a second record. Reusing the ID with different content (another photo, note, request or capture time), or on another case, is a 409 conflict, so new evidence is never silently dropped.
- **Owed work survives crashes.** New cases and new evidence are saved with `evaluation_pending: true` before the investigator runs; the flag is cleared in the same write as the outcome. If the server dies in between, the next flag delivery, a retried submission or `POST /resume` finishes the evaluation.
- **Provider failures.** The investigator gets at most 2 attempts per step. After that, evidence is kept, `last_failure` names the error type and the case can be resumed. Invalid investigator output (a request without instructions, a conclusion without a next action) counts as a failure.
- **Concurrent writers.** A lock per case serialises writers in one process. Every write checks the case `revision`; a writer that loses a race reloads and reapplies its change. An investigator decision is never applied over a case that changed while it ran: the evaluation stays owed and is redone from the newer state.
- **Isolation.** The investigator receives a deep copy and can only return a decision, which the service validates before applying.
- **Useful follow-ups.** The agent asks one question at a time only when the answer changes advice. Exact repeated questions are rejected. There is no lifetime three-question cutoff; new evidence can reopen investigation. If nothing useful can be checked now, it explains the gap and what evidence would allow progress.
- **Missing context does not block.** If palm details or measurements cannot be read, the case still opens and the gap is recorded as a limitation.
- **Evidence is checked twice.** The contract rejects photos without a media reference, notes-only answers without a note, and capture times without a time zone; the service rejects requests from another case, closed requests, the wrong evidence kind and capture times in the future. Validation also runs for in-process callers such as Module 6.
- **Automatic delivery.** After each HTTP screening run, saved flags are delivered to this module. A delivery failure is logged and never fails the screening; the next run or `palm sync-cases` delivers them.

`evaluating` appears in the history; the stored state moves straight to the investigator's outcome in one write.

## Agent actions and conversation

`read_case_history`, `read_measurement_history` and `inspect_photo` are read-only tools scoped to the current case. The model can call them in sequence and use their results before choosing its next action. Each run allows at most five model calls, eight tools and 22 seconds; the workflow permits two attempts. Only executed tool results populate `agent_runs`, shown as “What I checked”. A missing acquisition remains missing; reprocessing an image does not create a trend.

Farmer messages are persisted as case turns before review. A `reply` answers or explains without overwriting findings; `request_evidence` opens a targeted question; other outcomes save a finding. The OpenAI decision schema excludes specialist handoffs; the old `specialist_needed` state remains readable for historical cases. Module 6 publishes the saved reply with an ID derived from the farmer message ID. Retries finish pending work without another finding or duplicate reply. This works after recommendations too. Resolved cases remain closed.

The agent cannot control irrigation, book visits, contact specialists or schedule unattended monitoring. Those require separate integrations. Existing findings are retained as history; they are not rewritten when this code is deployed.

## Code map

- [schemas/records.py](schemas/records.py): case, request, evidence, finding, history and investigator-decision contracts; state transition table.
- [services/workflow.py](services/workflow.py): `InvestigationService`, the whole workflow.
- [services/openai_investigator.py](services/openai_investigator.py): OpenAI Responses API, image inputs, strict decision schema and safe provider failures. The application composition verifies photo ownership through Module 6; photo copies sent to OpenAI have metadata removed and are capped at 2048 pixels per side. Responses use `store: false`.
- [services/investigator.py](services/investigator.py): the `Investigator` boundary and `FakeInvestigator`, which exercises every branch deterministically and never inspects photo content.
- [repositories/](repositories/): `SqlCaseRepository` (tables `investigation_cases`, `investigation_case_flags`, `investigation_case_submissions`) and `MemoryCaseRepository` for tests and fakes.
- [api/routes.py](api/routes.py): HTTP routes.
- [../../investigation.py](../../investigation.py): composition with modules 1–4: context reader and flag delivery from the screening outbox.

## API

| Route                                 | Purpose                                                                          |
| ------------------------------------- | -------------------------------------------------------------------------------- |
| `GET /v1/farms/{farm_id}/cases`       | Case summaries, newest first                                                     |
| `POST /v1/farms/{farm_id}/cases/sync` | Deliver the farm's saved flags again and resume owed evaluations; safe to repeat |
| `GET /v1/cases/{case_id}`             | Full case: context, requests, evidence, findings, history                        |
| `POST /v1/cases/{case_id}/evidence`   | Direct evidence intake for operators and tests; farmers submit through Module 6  |
| `POST /v1/cases/{case_id}/resume`     | Finish an evaluation left owed by a failure or crash; safe to repeat             |
| `POST /v1/cases/{case_id}/resolve`    | Close the case; requires `expected_revision`                                     |

Errors: 404 unknown case or farm, 409 revision or identity conflict, 422 evidence that does not match an open request of the case. CLI: `uv run palm sync-cases [--farm FARM_UUID]`.

Contracts: [investigation case](../../../../contracts/events/investigation-case.schema.json), [evidence submission](../../../../contracts/events/evidence-submission.schema.json), [example case](../../../../contracts/examples/investigation-case.example.json).

## How it connects

| Source or consumer                   | Shared information and responsibility                                                                                                                                                                                                                       |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Module 4 → investigation             | Existing [flag event](../../../../contracts/events/palm-flagged.schema.json), delivered from the screening outbox by `sync_flags` after each HTTP screening run, by `palm sync-cases` or by the sync route.                                                 |
| Modules 1–3 → investigation          | Palm identity, geometry, measurement quality and acquisition context through `ServiceContextReader`.                                                                                                                                                        |
| Investigation → Module 6             | `EvidenceRequest` records (ID, accepted kinds, instructions, reason) on each case. Module 6 delivers them and stores media.                                                                                                                                 |
| Module 6 → investigation             | `EvidenceSubmission` with `submission_id`, `request_id` and `media_reference: "media:<media_id>"`. Module 6 calls `submit_evidence` from its outbox after committing the submission (implemented). Replies go back through `InteractionService.post_reply`. |
| Investigation → frontend             | Case summaries and full cases from the routes above.                                                                                                                                                                                                        |
| Knowledge collection → investigation | Reviewed source passages with citation metadata, for the model-backed investigator.                                                                                                                                                                         |

This module owns cases, request definitions and conclusions. Module 6 owns submitted media, messages and notifications. Acquisition, capture (`captured_at`) and submission (`submitted_at`) dates are stored separately.

## What remains

1. **Grounding and model evaluation.** Add reviewed agronomic knowledge passages and evaluate model findings on labelled palm photos. The OpenAI adapter is implemented; it must keep RGB substitutes distinct from infrared data and retain unconfirmed findings. Saved-record retrieval and automatic conversation replies are wired; external agronomic knowledge retrieval remains to be built.
2. **Background jobs.** The investigator runs inside the request today. Long model calls should move to a durable queue, which can reuse `evaluation_pending` as its work marker. `screen-farm` on the CLI does not deliver flags; run `sync-cases` after it.
3. **One open case per palm across processes.** In one process this is guaranteed; two server processes delivering different flags for the same palm at the same instant could open two cases. A database constraint would close this if the app ever runs multi-process.
   The [investigation UI](../../../../frontend/features/investigations/README.md) now connects the case list, requests, findings, evidence, timeline and resolution to the existing API. Coordinate contract changes with Module 6 and frontend contributors.

## Verify

From `backend/`: `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 uv run pytest -q tests/test_investigation_workflow.py tests/test_investigation_api.py`. The workflow tests use the in-memory repository and cover the main flow, duplicate and concurrent delivery, crash recovery, provider failures, cross-process conflicts and evidence validation. The API test runs a real screening flag through SQL and HTTP, including a restart and a failing delivery.

[Investigation UI](../../../../frontend/features/investigations/README.md) · [Module 6](../farmer_interaction/README.md) · [Setup and checks](../../../../docs/development.md)

## Farmer advice

The default model is `gpt-6-luna`, with reasoning effort set to `none` for quick, low-cost replies. Change `OPENAI_MODEL` in `backend/.env` when migrating, then restart the backend. Other models use their own default reasoning settings.

The investigator reads earlier questions and answers before choosing one useful follow-up or a practical recommendation. Written answers are enough when they support the next action; photos are requested only when useful. Advice uses everyday English, keeps possible causes separate from reported facts, and does not treat map colour measurements as a diagnosis. Exact repeated questions are rejected. The agent must not send the farmer to another specialist or recycle an old referral. It asks for useful missing evidence or explains what remains unknown, without inventing a diagnosis.
