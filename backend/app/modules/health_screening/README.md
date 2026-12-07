# Module 4 — Palm Health Screening

**Status:** working experimental screening. Saves priorities, rule explanations and `palm.flagged` events. Event delivery and case creation are not implemented.

## Why this module exists

A farmer cannot inspect every measurement manually. Screening identifies which palms warrant attention and explains which rule triggered. It supplies an inspection priority, not a confirmed disease diagnosis.

## What to build next

- **Investigation handoff:** after each HTTP screening run, saved flag events are delivered to Module 5 (`deliver_flags` in `main.py`). Delivery is idempotent and retried by the next run or `palm sync-cases`; a delivery failure is logged and never fails the screening. A durable queue with acknowledgement remains open; `events()` still lists the whole outbox.
- **Validated multispectral profiles:** evaluate source-specific thresholds against appropriately dated field evidence. Current RGB cutoffs are demonstration settings.
- **Freshness checks:** extend coverage for aging acquisitions, replaced measurements and profile changes so old priorities cannot silently remain current.

## How it connects

| Connection                             | Information exchanged                                                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Modules 1–3 → screening                | Current palm membership/geometry, saved indices, quality and acquisition provenance, assembled by the application.              |
| Rule profile → screening               | Source type, quality requirements, thresholds and immutable profile version.                                                    |
| Screening → farmer interface           | Saved statuses, counts, exact rule evidence and stale flags through GET/POST `/v1/farms/{farm_id}/screening`.                   |
| Screening → Module 5, planned delivery | `palm.flagged`: event, farm, palm, observation, screening run and profile references, priority, evidence and experimental flag. |

Quality gates run before rules. Results are `insufficient_data`, `no_anomaly`, `warning` or `high_priority`. Saved results are rechecked against current inputs. Qualifying events are stored in the same transaction as the result; their key prevents repeated screening of the same observation/profile from creating duplicate triggers.

## Where to start and what proves it works

Start with [evaluation.py](services/evaluation.py), [schemas](schemas/records.py), [profiles](profiles/defaults.py) and [persistence](repositories/sql.py). [screening.py](../../screening.py) supplies current context. Use fixture inputs and a temporary database.

For the new handoff, delivering the same flag twice must create one case; a failed delivery must remain retryable. Module 5 owns investigations and Module 6 owns notifications, so neither belongs in the rule evaluator.

[Event schema](../../../../contracts/events/palm-flagged.schema.json) · [Existing tests](../../../tests/test_screening.py) · [Setup and commands](../../../../docs/development.md)
