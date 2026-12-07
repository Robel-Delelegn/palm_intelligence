# Farm registration route

`route.ts` implements the frontend's same-origin gateway. Upstream failures become clear error states;
the UI never silently switches to hardcoded sample records. Authentication remains a shared backend milestone.

GET loads farm records. POST creates a complete registration, and PUT updates a registration with
an expected revision. Writes require JSON and reject cross-origin browser requests.
