# Shared example payloads

**Status:** registration, imagery import and screening profile schemas/examples implemented; investigation fixtures remain planned.

## Current example

`synthetic-farm.json` describes a fictional rectangle near Liwa and five fictional palms.
It is not a surveyed farm, satellite acquisition or agricultural evidence.
Every import includes `schema_version` and required farm-level `is_synthetic`; output palms inherit
that flag. Unknown crown dimensions stay null; example radii are labelled estimated.
Positions use WGS84 longitude first, latitude second.

Import using `uv run palm import-farm ../contracts/examples/synthetic-farm.json` from `backend/`,
after `uv run palm init-db`. Identical repeats are safe. Changed data with an existing identity
is rejected, and one bad palm invalidates the whole import. See `farm-import.schema.json` for constraints.

## Purpose

Provide safe fixtures for consumers while producer modules are being built.

## What will be built here

- Small, explicitly synthetic JSON examples for each contract.
- Normal, warning, high-priority, insufficient-data and failure cases.
- Examples with historical acquisition dates, unknown evidence capture dates and uncertain investigation outcomes.

## First implementation step

Create one internally consistent synthetic farm/palm/case chain, then use it in backend contract tests and frontend mocks.

## Working agreement

Keep changes within this responsibility and coordinate contract changes with consumers. Update this README with implemented behavior, setup and verification commands when code is added. See the [project overview](../../README.md) for module ownership and the integration plan.

## User-supplied farm center

`provided-location-demo.json` places a second development layout around the supplied point **23°04′41.8″N, 54°06′28.2″E**: latitude **23.0782777778**, longitude **54.1078333333**. Only that center was supplied by the user. The square boundary, five palm coordinates and crown radii are synthetic and must not be interpreted as a surveyed farm inventory. The frontend selects this layout initially when present and marks the provided center separately. The original synthetic Liwa fixture is preserved.

Import from the repository root with `backend/.venv/bin/palm import-farm contracts/examples/provided-location-demo.json`. Re-importing the same payload is idempotent.

`imagery-manifest.template.json` is a deliberately non-runnable calibration template; replace every example with verified delivery metadata. `imagery-import.schema.json` is generated from the backend acquisition manifest. RGB map previews need neither file and must retain their `rgb_proxy` provenance.

`rgb-screening-profile.json` is the experimental default rule set, generated from the screening module. `screening-profile.schema.json` validates imported profiles. The example cutoffs are for testing the RGB workflow, not agronomic thresholds.
