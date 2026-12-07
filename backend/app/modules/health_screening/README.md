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
