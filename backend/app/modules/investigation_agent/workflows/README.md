# Persistent investigation workflow

**Status:** planned; start with the persistent case workflow in the [module guide](../README.md).

Implement persisted transitions under a revision/concurrency guard. Proposed states are `opened`, `evaluating`, `awaiting_farmer`, `recommendation_ready`, `inconclusive`, `needs_specialist` and `resolved`; agree on the final enum with the case UI owner before exporting schemas.

First build flag → case → fixture evidence request → saved wait → evidence event → saved finding using fake model/context/evidence adapters. Waiting ends the job; it does not run a polling agent loop. Duplicate events must not repeat mutations, and a provider/transport failure must remain distinguishable from a scientific outcome.

Keep queue transport in shared infrastructure and transition decisions here. Test restart, duplicate/concurrent events, missing or mismatched context and a bounded retry failure. See the module guide for proposed records, dependencies and completion criteria.
