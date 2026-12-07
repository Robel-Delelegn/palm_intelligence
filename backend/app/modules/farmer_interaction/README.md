# Module 6 — Farmer Interaction

**Status:** to build. Adds photo evidence, conversations and notifications to the existing farmer app.

## Build here

1. Agree on case/request references and submission contracts with Module 5 and the frontend.
2. Accept photos and observations, validate file content/size and verify the farm, palm, case and request match.
3. Store media through a replaceable storage adapter. Persist evidence metadata and an event to resume the investigation; make retries safe and clean up failed uploads.
4. Provide evidence retrieval and persistent conversation history. Sender roles come from the server; save messages before dispatching agent work.
5. Add in-app notifications with saved read state and links to the correct case/request.

Preserve capture time separately from submission time. The investigation decides whether evidence completes a request. Video processing, voice and external notification channels can follow the photo workflow.

## Boundaries

Owns submitted evidence, message history and notification delivery. Module 5 owns request definitions and conclusions. Add schemas, storage integration, persistence and thin HTTP routes here as needed; no endpoints exist yet.

Use a fake case reader, synthetic photos and temporary storage/database to work independently. Agree on fixtures and API proxy changes with the [frontend contributors](../../../../frontend/features/README.md).

## Completion checks

Evidence, conversations and read state survive restart. Retries create no duplicate records or events. Invalid files and wrong-case submissions are rejected; partial failures can be recovered.

Put new tests in `backend/tests/` for automatic discovery. [Setup and checks](../../../../docs/development.md)
