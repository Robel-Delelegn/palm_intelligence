# Module 4 — Palm Health Screening

**Status:** working experimental screening. Converts saved measurements into priorities, rule evidence and persisted `palm.flagged` events.

Quality gates run before rules. Results are `insufficient_data`, `no_anomaly`, `warning` or `high_priority`; a priority is not a diagnosis. Rule profiles are versioned, and outdated results are withheld.

## Remaining work

- Connect flag events to Module 5 through durable delivery with retries and acknowledgement. The current `events()` operation only lists stored events.
- Validate multispectral profiles against appropriately dated field evidence. Current RGB cutoffs are demonstration settings.
- Extend freshness coverage for aging acquisitions, replaced measurements and profile changes.

Start with [evaluation.py](services/evaluation.py), [schemas](schemas/records.py), [profiles](profiles/defaults.py) and [persistence](repositories/sql.py). [screening.py](../../screening.py) supplies current farm and measurement context.

Use fixture inputs and a temporary database. A completed handoff must tolerate repeated events without duplicate cases and retain the experimental flag. Module 5 owns investigations; Module 6 owns notifications.

[Event schema](../../../../contracts/events/palm-flagged.schema.json) · [Existing tests](../../../tests/test_screening.py) · [Setup and commands](../../../../docs/development.md)
