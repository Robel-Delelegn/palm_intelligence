# Frontend verification

**Status:** geographic unit tests, seven HTTP integration checks, production build and browser checks cover the local registration flow.

## Automated checks

From `frontend/`:

```bash
npm run test:unit
npm run typecheck
npm run format:check
npm run build
```

`registration-geometry.test.mjs` verifies decimal/DMS parsing (including the supplied farm location), invalid coordinate rejection, longitude/latitude order, 1 km² area, 1,000 metre sides, radius distances and exclusion of polygon holes.

With both services running and both shared synthetic fixtures imported:

```bash
npm run test:integration
```

`api.test.mjs` checks the page, stored coordinates and unknown radii, synthetic provenance, rejected paths and invalid write bodies, origin validation, and preserved backend statuses. `PALM_TEST_URL` overrides the frontend URL. These tests do not save records; fixtures remain hidden from the farmer UI.

Backend `tests/test_registration_writes.py` uses temporary databases to verify create/edit/restart persistence, stable UUIDs and timestamps, empty farms, radius changes, idempotent creates, conflict rejection and atomic rollback.

## Browser checks

Verified in the live browser at desktop and 390px phone widths using a temporary QA farm, removed after verification:

- Enter DMS coordinates and preview a default 1,000 × 1,000 metre monitoring square.
- Click a palm center and crown edge to create a 3.8 m radius circle.
- Add another palm through the map-center action with a 4.0 m radius.
- Save, reload and find both labels/radii in the normal farm directory.
- Reopen Edit palms, change P001 to 4.3 m, save and reopen successfully.
- Desktop and mobile registration keep the actual satellite map visible, with circles at stored centers.
- No existing registrations produces an onboarding view rather than fictional palm positions.

Saved data uses the backend database. Unsaved drafts warn before leaving, but do not survive a full reload. Dense-farm performance, authentication, user ownership and farmer usability testing remain open.
