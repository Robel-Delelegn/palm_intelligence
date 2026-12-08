# Investigation workspace — Module 5

**Working:** the Palm care workspace is part of the existing farmer app. Open it from the navigation, a palm record or a notification. Cases are real backend records; an empty queue never substitutes sample cases.

## Purpose and connection

Screening identifies a palm that needs attention. Module 5 owns its case, requests, findings and resolution. This interface turns those records into a clear next step and delegates responses to [evidence](../evidence/README.md), messages to [conversation](../conversation/README.md) and updates to [notifications](../notifications/README.md).

- `care-workspace.tsx`: searchable active, needs-input and resolved queues.
- `case-detail.tsx`: flag measurements and reasons, requests, unconfirmed findings, evidence, timeline and resolution with revision checks.
- `sent-evidence.ts`: merges saved submissions and accepted case evidence by submission ID, preserving pending/rejected states and photos without duplicates. Failed reads show a retry message.
- `use-care.ts`: refreshes farm cases and notifications every 20 seconds while visible. Case detail refreshes every 15 seconds. Farm/case changes cancel obsolete reads.
- `../../lib/api/care.ts`: generated backend types, request handling and message pagination.

The same-origin `/api/care/{farm}/…` proxy forwards allowlisted operations. Module 5's global case routes are checked against the selected farm before forwarding. Case URLs preserve farm and case selection across reload. Measurements remain tied to their original flag; findings identify whether they concern the current or an earlier flag.

The `/farms/{farmId}/cases` and `/farms/{farmId}/cases/{caseId}` links redirect into the same Palm Care workspace. `/?farm=…&palm=…` opens the selected palm on the map.

## Remaining work

The backend uses OpenAI for questions and advice. Add reviewed agricultural knowledge and evaluate its conclusions on labelled palm photos. The frontend renders server conclusions and limitations; it does not infer diagnoses or pretend to inspect photos. Authentication and farm authorization remain a shared backend responsibility before public deployment.

Verify case reopening, every state, revision conflicts, failed reads and keyboard/mobile navigation. [Setup and checks](../../../docs/development.md)
