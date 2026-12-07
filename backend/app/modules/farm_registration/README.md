# Module 1 — Farm and Palm Registration

**Status:** working local prototype. Farm creation/editing, manual palm marking, JSON import, persistent IDs and map reads are implemented.

## Why this module exists

Every measurement, investigation and farmer submission must refer to the same real palm. This module is the source of truth for farm boundaries, palm locations and crown radii. It gives the rest of the system stable records instead of guessed tree positions.

## What to build next

- **Single-palm lookup:** add a farm-scoped service operation so an investigation can retrieve one palm without loading the whole farm. Reject missing or wrong-farm IDs. Agree on any new HTTP route with its consumer.
- **File imports:** accept CSV/GeoJSON through the existing validation path, with row-specific errors and atomic saves. This reduces manual entry for farms that already have tree records.
- **Farm ownership:** connect registration to the shared identity/membership system when implemented, so farmers can access only their own records.

## How it connects

| Connection                     | Information exchanged                                                                                                                  |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Farmer map → registration      | Farm name, boundary, palm coordinates and individual crown radii; edits include the expected revision.                                 |
| Registration → farmer map      | Saved farm/palm IDs, labels, geometry and GeoJSON for displaying the actual registration.                                              |
| Registration → Module 2        | Palm coordinates and crown radii that define which image pixels to sample.                                                             |
| Registration → Modules 4 and 5 | Current farm membership and palm context, used to detect stale results and identify the palm under investigation. Module 5 is planned. |

Existing HTTP routes provide farm creation, registration updates and farm/palm/map reads. Internal consumers use `RegistrationService`. Coordinates are WGS84 longitude/latitude; radii are metres. A geometry change must leave downstream stale-measurement detection intact.

## Where to start and what proves it works

Start with [registration.py](services/registration.py), the [repository interface](repositories/interface.py), [schemas](schemas/records.py) and [routes](api/routes.py). Use the [synthetic farm](../../../../contracts/examples/synthetic-farm.json) and [registration tests](tests/test_registration.py).

A new lookup must return the correct palm only within its farm. Imports and edits must preserve stable IDs, reject invalid geometry or stale edits, and leave no partial data after failure.

[Setup and checks](../../../../docs/development.md) · [System connections](../../../../docs/README.md)
