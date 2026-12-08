# Case conversation — Module 6

**Working:** ordered case messages, a draft composer, safe retries and saved history. Resolved cases are read-only.

## Purpose and connection

`case-conversation.tsx` keeps the farmer's notes and questions attached to the correct palm investigation. The case supplies its farm/case reference and saved messages. The typed client reads all history pages in server sequence order and posts through `/api/care/{farm}/cases/{case}/messages`.

The backend assigns sender roles. Message IDs and exact payloads are reused after an uncertain send so retrying cannot create a duplicate. Drafts are scoped to each farm/case in session storage; switching cases cannot send a note to the wrong palm. Confirmed messages persist in the backend and are refreshed with case detail.

## Remaining work

Module 5's `message_consumer` is still unwired. Messages are saved for review; there is no automatic model reply yet. When that consumer is connected, investigator replies will appear through the same history and notifications. Evidence requests must be answered through their response form, not by leaving a conversation message.

Verify drafts across case switches, failed sends and retries, server ordering, reload persistence and resolved-case behavior. [Setup and checks](../../../docs/development.md)
