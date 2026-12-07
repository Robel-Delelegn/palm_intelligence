# Module 4 — Palm Health Screening

**Status:** implemented local screening engine, persistence, API and farmer interface.

## Responsibility

Turn saved index medians into explainable inspection priorities. This module owns immutable rule profiles, screening runs and a durable `palm.flagged` outbox. It never reads another module’s private tables. `app/screening.py` composes registration and measurement public services into the module-owned `ScreeningInput` contract. The evaluator can run from fixtures with no database, imagery or model provider.

## Behavior

Quality gates run before rules: missing observations/indices, insufficient total or per-index pixel counts, usable crown fraction, changed geometry, source mismatch, synthetic input under validated rules, and multispectral acquisition age. Unusable input yields `insufficient_data`; it cannot pass or flag a palm. Otherwise the highest triggered rule wins: `high_priority`, `warning`, then `no_anomaly`. Passing is not a guarantee of health.

Every result stores the observation ID, input fingerprint, profile fingerprint, exact values/comparisons, rule IDs and next step. Strict and inclusive comparison operators are supported. Profiles are immutable by ID/version; changes require a new version. A GET rechecks current palm membership, geometry, measurement identity and quality/age; outdated priorities are withheld until another run. Removed palms disappear and added palms need screening.

The default **RGB screening v1** is experimental and only applies to RGB-derived indices. Its demonstration cutoffs are NDVI < -0.55 or NDRE < -0.45 for high priority; NDVI < -0.48 or NDRE < -0.36 for warning. They are workflow settings, not calibrated agricultural thresholds. They must not be applied to multispectral observations. Import a source-matched profile for those observations after appropriate validation. The default multispectral maximum age is 90 days, configurable in the profile; historical imagery requires an explicitly considered policy.

## Run

From `backend/`:

```sh
uv run palm init-db
uv run palm screen-farm FARM_UUID
uv run palm screen-farm FARM_UUID --profile /absolute/path/rules.json
uv run palm export-contracts ../contracts
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 uv run pytest -q tests/test_screening.py
```

- `GET /v1/farms/{farm_id}/screening`: latest saved results, revalidated against current inputs.
- `POST /v1/farms/{farm_id}/screening`: evaluate saved measurements; `{}` selects RGB v1, or supply `profile_id` and `profile_version` for an imported profile.
- Configuration schema: `contracts/examples/screening-profile.schema.json`.
- Example profile: `contracts/examples/rgb-screening-profile.json`.

Screening does not purchase imagery or recalculate measurements. The farmer app supplies a sorted inspection queue, priority filters, coordinated crown/marker colors, expandable rule evidence and location actions. Recalculation refreshes screening freshness immediately.

## Investigation handoff

Qualifying results atomically save an outbox event in the same transaction as the run. The key combines farm, palm, observation and profile fingerprint, so repeated runs do not duplicate triggers. Events carry the experimental flag and all rule evidence. `ScreeningRepository.events()` is the current local handoff operation. There is no event delivery worker, case creation, notification or diagnosis yet; the investigation module must add consumption/acknowledgement and must preserve experimental provenance.

## Verification and limitations

`backend/tests/test_screening.py` covers threshold equality, all operators, priority precedence, quality/source/age gates, profile validation/immutability, restart persistence, repeated requests, changed geometry/membership and atomic rollback on outbox failure. The current deployment is local only; authentication and farm access controls precede a shared deployment.

## Remaining work

[Contributor start guide](../../../../docs/contributing/README.md) · [Backend setup](../../../README.md)

### Investigation handoff fixture and delivery contract · suggested starting point

- [ ] Add a synthetic `palm.flagged` example validated against the existing [event schema](../../../../contracts/events/palm-flagged.schema.json).
- [ ] Agree with the investigation contributor on how the consumer gets authoritative palm/observation context and preserves experimental provenance.
- [ ] Coordinate with the event-delivery contributor on a public outbox claim/acknowledgement adapter. `events()` currently lists records; it does not track delivery or consume them.
- [ ] Add integration tests for repeated delivery, consumer failure and restart. Coordinate who owns the integration test and delivery changes.

**Done when:** the same flag can be delivered twice and creates only one case; a failed attempt remains retryable. The fixture/contract PR can land before the worker and case implementation, but do not call delivery complete until that integration passes.

### Validated multispectral screening profiles · requires real evidence

- [ ] Agree on sensor, calibration, imagery age and date-matched field evidence with the satellite processing and research contributors.
- [ ] Record the rationale and evaluation evidence for each cutoff/quality requirement. Keep calibration and evaluation examples separate.
- [ ] Import a new source-matched profile ID/version and compare its priorities against the evaluation set, including false alarms and missed cases.

**Done when:** a reproducible evaluation supports the stated profile scope. Until then, keep `validation: experimental`. Existing RGB demonstration cutoffs must not be copied into a supposedly validated multispectral profile. The schema permits a validated label; that label alone is not scientific validation.

### Extend saved-result freshness coverage

Add application-level tests for a saved multispectral result aging out, replaced observations and rule-version changes. Verify that GET withholds outdated priorities, counts still match current farm membership, and re-screening does not emit duplicate observation/profile flags. Existing tests already cover equality, basic age gates, changed geometry, membership and outbox rollback; extend the gaps.

## Where to work

[services/evaluation.py](services/evaluation.py) contains the pure evaluator; [schemas/records.py](schemas/records.py) defines profiles/evidence/events; [profiles/defaults.py](profiles/defaults.py) supplies RGB v1; [repositories/sql.py](repositories/sql.py) owns persistence. [app/screening.py](../../screening.py) adapts current registration/analysis into `ScreeningInput`; coordinate cross-module wiring there.

Use `ScreeningInput` fixtures and a temporary database; no model provider or raster is required. Module 5 consumes flag events and owns cases. Module 6 owns farmer notifications; this module must not start sending notifications itself. Add tests to `backend/tests/test_screening.py` or another discovered test file, and update the guide with actual delivery status when implemented.
