# Case conversation — Module 6

**Working:** ordered case messages, a draft composer, safe retries and saved history. Resolved cases are read-only.

## Purpose and connection

`case-conversation.tsx` keeps the farmer's notes and questions attached to the correct palm investigation. The case supplies its farm/case reference and saved messages. The typed client reads all history pages in server sequence order and posts through `/api/care/{farm}/cases/{case}/messages`.

The backend assigns sender roles. Message IDs and exact payloads are reused after an uncertain send so retrying cannot create a duplicate. Drafts are scoped to each farm/case in session storage; switching cases cannot send a note to the wrong palm. Confirmed messages persist in the backend and are refreshed with case detail.

Enter sends the response; Shift+Enter adds a line. `Record voice` uses the shared voice input to record up to 90 seconds and append an editable transcript. The farmer reviews it before sending. Microphone permission is requested only on click; cancellation/navigation stops recording. Failed transcription can be retried while the form stays open.

## Remaining work

The OpenAI investigator receives farmer messages, remembers earlier turns, uses case-scoped tools, and saves a reply. Written answers can be supplied here; photos still use the evidence form. Explanations preserve the current plan, while new findings or targeted requests update Overview. Failed reviews remain pending and can be retried from the case banner. Durable background delivery is the next step for slow or offline connections.

Verify drafts across case switches, failed sends and retries, server ordering, reload persistence and resolved-case behavior. [Setup and checks](../../../docs/development.md)
