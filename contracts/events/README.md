# Domain event contracts

**Status:** `palm.flagged` is implemented; investigation events are planned.

`palm-flagged.schema.json` is generated from the screening module's `FlagEvent` contract via `uv run palm export-contracts ../contracts` from backend. Events contain the farm, palm, observation, screening run, immutable profile fingerprint/version, priority and exact rule evidence. The `experimental` flag must be preserved by consumers.

Events are persisted atomically with screening results in the module-owned outbox. Deduplication uses farm + palm + observation + profile fingerprint. Repeating the same screening does not create a second trigger. Delivery and consumer acknowledgements are not implemented; Module 5 must add a durable consumption mechanism and deduplicate by event identity before opening cases.

Next define `investigation.evidence_requested`, `investigation.evidence_submitted`, recommendations and follow-up events alongside the case state machine. No notifications are sent by screening alone.
