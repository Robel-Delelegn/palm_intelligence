# Photo evidence

**Status:** to build with [Module 6](../../../backend/app/modules/farmer_interaction/README.md).

- Show the palm and request instructions before selecting photos.
- Support photo selection/capture, review, removal and optional observations.
- Show upload progress, server validation errors and safe retry.
- Display saved evidence from the backend; keep capture and submission dates separate.

Use synthetic photos and a mock upload adapter until the API exists. Completion means a photo persists under the correct request after reload, retries create no duplicate, and failed uploads remain recoverable. Unsent file selections may need re-selection after reload.

[Setup and checks](../../../docs/development.md)
