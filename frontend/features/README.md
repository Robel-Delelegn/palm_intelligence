# Farmer application feature ownership

The farm map, registration/editor, palm inspector and screening queue are implemented. The investigation, evidence, conversation and notification directories below are scaffolds. Build these features into the existing farmer application; a separate company dashboard is outside this milestone.

[Contributor guide](../../docs/contributing/README.md) · [Frontend setup/checks](../README.md)

## Choose a frontend feature

| Feature                                    | First deliverable                                    | Backend partner           |
| ------------------------------------------ | ---------------------------------------------------- | ------------------------- |
| [Investigations](investigations/README.md) | Case detail with outstanding request and next action | Investigation module      |
| [Evidence](evidence/README.md)             | Photo submission, retry and saved gallery            | Farmer interaction module |
| [Conversation](conversation/README.md)     | Case-scoped history and message submission           | Farmer interaction module |
| [Notifications](notifications/README.md)   | In-app request list with persistent read state       | Farmer interaction module |

Agree on the same synthetic records and typed API adapter with the backend partner. Mock adapters are for explicit development/test use; the normal app must not substitute invented cases or successful submissions when the API fails. No case/evidence/message/notification endpoints exist yet.

## Preserve existing features

- [farms](farms/README.md): registered boundaries/palms and map interaction.
- [palms](palms/README.md): saved record, measurements and screening evidence.
- [screening](screening/README.md): priority summary, filters and result lookup.
- [dashboard](dashboard/README.md): reserved for farmer overview composition; avoid a second overlapping screen without a concrete need.

Keep feature components in their own folders. Coordinate page/routing, global styles, shared API client and proxy changes; do not make each feature rewrite the farm workspace. Read [frontend/AGENTS.md](../AGENTS.md) and the relevant installed Next.js guides before code changes.

New APIs need corresponding Next.js proxy allowlists and generated TypeScript contracts. Backend domain logic, model credentials and storage paths must stay out of UI components. Check desktop and phone widths, keyboard access, loading/empty/error/retry states and reload behavior before a PR.
