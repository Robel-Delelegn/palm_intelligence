# Tests

- [contracts](contracts/test_registration_contracts.py): registration schema and OpenAPI consistency.
- [Backend tests](../backend/tests/): API, measurements, screening and persistence behavior.
- [Registration tests](../backend/app/modules/farm_registration/tests/test_registration.py): domain validation and repository behavior.
- [Frontend tests](../frontend/tests/): geometry and HTTP integration.

New backend feature tests belong in `backend/tests/`, unless test discovery is explicitly updated. Use temporary data and fake external services.

[Commands and UI checks](../docs/development.md)
