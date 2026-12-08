# Palm details

**Status:** working. Shows the selected palm’s record, measurements, calculation method and screening evidence.

## Why this feature exists

A map marker alone does not explain a palm’s condition or why it was flagged. This view brings its identity, measurements and evidence together and will be the entry point to its investigation.

## What to build next

- Done: the selected palm shows its investigation and links to it, and `/?farm=…&palm=…` reopens a palm from a case.
- Add navigation to photo submission without losing the selected farm/palm.
- Preserve clear loading, missing-data and stale-measurement states as new sections are added.

## How it connects

Module 1 supplies the palm record; the farm analysis API supplies Module 2/3 results; Module 4 supplies rule evidence. Module 5 will supply case references. Link to the [investigation view](../investigations/README.md) only when a saved case exists or an agreed creation operation is available.

Start with [palm-panel.tsx](palm-panel.tsx) and [palm-measurements.tsx](palm-measurements.tsx). Calculations and diagnoses do not belong in these components.

**Completion:** selecting a palm consistently shows its own data and reaches its own case. Returning from evidence submission restores the same context on desktop and mobile.

[Setup and checks](../../../docs/development.md)
