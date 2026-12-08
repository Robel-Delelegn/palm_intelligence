# Case conversation

**Status:** to build. Message storage belongs to [Module 6](../../../backend/app/modules/farmer_interaction/README.md), which already provides `GET`/`POST /v1/farms/{farm_id}/cases/{case_id}/messages` (server-assigned `sequence` and `sender_role`, retry by `message_id`). Investigator replies originate in Module 5. The proxy still needs these routes.

## Why this feature exists

The farmer may need to answer questions, describe recent changes or ask for clarification. A conversation attached to the case keeps those observations alongside the investigation instead of losing them in a separate chat.

## What to build

- Ordered message history and a text composer with pending, failed and saved states.
- Clear sender identity using server-assigned roles.
- Evidence-request actions linking to photo submission and finding links to case detail.
- Safe retries and draft handling when switching between cases.

## How it connects

Open with a case reference from investigation detail. Read and send messages through Module 6; it persists the message and passes relevant work to Module 5. Later replies return through the saved history. Use an agreed refresh/polling approach initially; streaming is not a prerequisite.

Start with shared history/send fixtures. Do not call the model from the browser or invent a reply while the backend is unavailable.

**Completion:** messages survive reload with correct ordering and attribution. Retrying a send creates one message, a case switch cannot misdirect a draft, and delayed replies or failed sends remain understandable.

[Setup and checks](../../../docs/development.md)
