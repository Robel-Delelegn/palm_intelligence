# Screening persistence

**Status:** implemented.

`sql.py` owns `screening_profiles`, `screening_runs`, `screening_heads` and `screening_outbox`. Runs and events commit atomically. The farm head records the last requested run, including when an older identical run is reused. Repeat observation/profile flags are deduplicated. Event delivery/acknowledgement belongs to the future integration worker.

See [module setup and handoff](../README.md).
