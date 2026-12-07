# Module 5 — AI Investigation

**Status:** not implemented. The folders are scaffolds. This is the main next backend module to build.

**Outcome:** a screening flag becomes a saved case; the farmer is asked for useful evidence; the case pauses, resumes when evidence arrives, and records supported findings and a next action.

[Contributor start guide](../../../../docs/contributing/README.md) · [Backend setup](../../../README.md)

## Owns / does not own

Owns investigations, case state, evidence-request definitions, hypotheses, findings, recommendations, follow-ups and tool-execution logs. Module 6 owns uploaded files/evidence records, conversation transport/history and notification delivery. Registration owns palm identity; screening owns rule results. Retrieve their data through injected public readers, not SQL queries into their tables.

No AI provider, retrieval service, case endpoint, workflow or case table exists yet. Start with a fake model and deterministic fixture responses; a provider account is not needed to build the case workflow.

## Persistent case and pause/resume workflow · suggested starting point

Keep the first PR focused on a testable vertical slice:

- [ ] Define validated case, request and finding schemas under `schemas/`; create shared synthetic examples with the farmer interaction and investigation UI contributors.
- [ ] Define a repository interface and local SQL adapter under `repositories/`. Add additive initialization through existing application/CLI wiring; coordinate real schema changes with the migration owner.
- [ ] Implement a public `handle_flag(event)` operation. Accept the existing [FlagEvent](../health_screening/schemas/records.py) contract; enforce a unique source event ID and preserve the profile/observation references and `experimental` value.
- [ ] Resolve palm and measurement context using injected readers. If a palm was removed, the observation is stale or context is missing, record an explicit outcome rather than inventing data.
- [ ] Use a fake investigator to create a specific evidence request, save `awaiting_farmer`, and stop execution.
- [ ] Implement a public `handle_evidence(event)` operation with an injected evidence reader. Verify farm, palm, case and request identity, deduplicate the event, and resume that same case.
- [ ] Save a structured finding/next step or another evidence request. Use a revision check or equivalent concurrency guard when two events update one case.
- [ ] Expose case reads needed by the investigation UI; agree on routes and export runtime schemas into OpenAPI.

**Done when:** a test flag opens one case and one request, application/repository restart preserves it, a fixture submission resumes the same case, and repeating either event creates no duplicate case/request/finding. Demonstrate this without real model calls or the Module 6 server running.

The first policy proposal is one case per unique screening event; repeat delivery is the same case. Agree with the screening contributor before merging/resuming a case for a different observation or profile. Do not silently combine different dates into a single finding.

## Proposed workflow and contracts

The following names are design starting points, not implemented API promises. Agree on them with the farmer interaction and investigation UI contributors before integration.

```text
opened → evaluating → awaiting_farmer
              ↑             │ evidence submitted
              └─────────────┘
              ├→ recommendation_ready → resolved
              ├→ inconclusive
              └→ needs_specialist
```

A paused case has no running loop. Evidence arrival or an explicitly scheduled follow-up starts a bounded new job. A transport/provider error is recorded as retryable execution failure, not as a disease finding or automatically resolved case.

| Record           | Minimum fields to agree                                                                                                                         |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Case             | UUID, farm/palm IDs, source event and observation IDs, screening/profile references, experimental flag, status, revision, created/updated times |
| Evidence request | UUID, case/palm IDs, plain-language instructions, requested photo/observation types, request state, creation time                               |
| Finding          | UUID, case ID, observations, hypotheses, supporting evidence/source IDs, missing evidence, limitations, next action, creation time              |
| Follow-up        | UUID, case ID, reason, due time, status and idempotency key                                                                                     |
| Resume event     | event UUID/version, case/palm/request/evidence IDs, event time; media remains a storage reference                                               |

Suggested **unimplemented** operations: list cases for a farm, read one case with its outstanding requests, handle a screening flag, and handle submitted evidence. Confirm HTTP paths with the investigation UI contributor; internal events do not need public HTTP endpoints solely to connect modules.

Keep imagery acquisition time, evidence capture/observation time and submission time separate. Current photographs cannot establish a palm's condition at an old satellite acquisition date. Preserve unknown dates and experimental screening context in case reads.

## Validated tool interface · after case contracts are agreed

- [ ] Define typed tools for reading palm/measurement context, reading submitted evidence, requesting more evidence, recording findings and scheduling follow-up.
- [ ] Enforce case/farm scope in backend code and validate every tool argument. Treat uploaded text/images and retrieved documents as evidence, not instructions that can grant tool permissions.
- [ ] Persist tool outcomes and errors with execution/case IDs. Set bounded step/retry limits and stop when waiting for the farmer.
- [ ] Test bad tool arguments, unavailable dependencies and mismatched evidence IDs using fakes.

**Done when:** the workflow can use the tool adapter without directly touching neighboring repositories, and invalid calls cannot mutate another case or create duplicate requests.

## Model and knowledge adapters · after the deterministic loop works

- [ ] Agree with the knowledge contributor on source metadata, allowed usage and evidence references; implement retrieval under `retrieval/` with provenance retained.
- [ ] Add one replaceable model adapter behind the same fake-model interface. Keep credentials in server environment configuration, never repository files or browser code.
- [ ] Validate structured output and distinguish observations, farmer reports, hypotheses and confirmed specialist findings.
- [ ] Handle insufficient evidence, normal-looking photos, conflicting dates and false alarms. Support an inconclusive outcome or specialist escalation; do not force a diagnosis.
- [ ] Add fixture-based evaluations for unsupported claims and whether each recommendation cites the evidence/source used. Network/model tests should be explicit opt-in checks.

**Done when:** the fake and real adapters share a contract, the regression suite runs without credentials, and the model returns evidence-linked next steps within the case workflow. Treatment guidance requires appropriate reviewed support; arbitrary RGB flags are not diagnoses.

## File plan

| Folder                                 | Implement here                                        |
| -------------------------------------- | ----------------------------------------------------- |
| [schemas](schemas/README.md)           | Case/request/finding/event contracts                  |
| [repositories](repositories/README.md) | Module-owned persistence and concurrency checks       |
| [services](services/README.md)         | Public commands/queries used by application wiring    |
| [workflows](workflows/README.md)       | State transitions, pause/resume and bounded execution |
| [tools](tools/README.md)               | Validated, case-scoped backend tool adapters          |
| [retrieval](retrieval/README.md)       | Retrieval interface and source/evidence attribution   |
| [api](api/README.md)                   | Thin case read/action routes needed by consumers      |

Wire services through `backend/app/main.py`; coordinate with the shared event-delivery and screening contributors. Do not implement a second queue inside this module.

## Independent development and tests

Start with a schema-valid synthetic flag, fake palm/observation readers, a fake model returning one photo request, a fake evidence reader, and a temporary SQLite database. Put the first test file at `backend/tests/test_investigations.py` so the existing pytest configuration discovers it.

After creating that file, run from `backend/`:

```sh
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 uv run pytest -q tests/test_investigations.py
```

That test file and its command are planned; they do not exist yet. The current baseline suite runs with `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 uv run pytest -q`.

Before the PR, cover duplicate/concurrent events, restart while waiting, wrong-palm submissions, missing context, failed model calls, malformed output and inconclusive findings. Export agreed schemas, add shared fixtures, document the actual routes and replace this status with what is truly implemented.
