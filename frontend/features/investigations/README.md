# Investigations

**Status:** working. Farmers can list a farm's investigations, open a case at its own URL, read requests, guidance, the evidence they sent and why the palm was flagged, retry a paused review, and close a case. Answering requests from the app is the next feature ([photo evidence](../evidence/README.md)).

## Why this feature exists

A flagged palm needs an understandable next step. This view explains the investigation's current state, what is known and what the farmer should do next, without turning experimental screening into a diagnosis.

## What exists

| Where                                                                   | What it shows                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/farms/{farm_id}/cases` ([case-list.tsx](case-list.tsx))               | Open and resolved cases, ordered so that cases needing the farmer come first, with each case's state, open requests or latest next step. Shows loading, empty, missing-farm and failed-read states, with retry.                                                                                                                                                                                                            |
| `/farms/{farm_id}/cases/{case_id}` ([case-detail.tsx](case-detail.tsx)) | The palm and state, open requests (instructions, reason, accepted answers), guidance (next step, observations, possible causes marked unconfirmed, limits), evidence sent (photos load through the proxy; see below), why the palm was flagged (triggered rules, index values, caveats) and history. Actions: **Try the review again** when an evaluation is owed, and **Close this investigation** with an optional note. |
| Palm details ([palm-case-link.tsx](palm-case-link.tsx))                 | A card for the selected palm's open case, or its most recent case, linking to the case.                                                                                                                                                                                                                                                                                                                                    |
| Farm explorer                                                           | A **Cases** link with the open count in the side rail and the heading (the rail is hidden on phones).                                                                                                                                                                                                                                                                                                                      |

Both case pages use real URLs, so a case reopens after reload. **Show palm on map** links to `/?farm=…&palm=…`, which reopens the farm explorer on that palm, then cleans the address bar.

**What you've sent** merges the case's accepted evidence with Module 6 saved submissions in [sent-evidence.ts](sent-evidence.ts), one entry per `submission_id`. A submission is _Received_ once the case holds it or delivery succeeded, _Saved · not passed on yet_ while delivery is pending (for example after a failed attempt), and _Not used_ with its rejection reason if Module 5 refused it. Evidence recorded directly on the case is shown too. If the submissions can't be loaded, the section says so and offers **Try again** rather than showing an empty list. Tests: [`tests/sent-evidence.test.mjs`](../../tests/sent-evidence.test.mjs).

State presentation lives in [case-ui.tsx](case-ui.tsx):

- `awaiting_farmer` → "Your input needed".
- `recommendation_ready` → "Next step ready".
- `inconclusive` and `specialist_needed` keep their own labels.
- Any unresolved case with `evaluation_pending` shows as "Review paused", because the backend evaluates inside the request, so an owed evaluation was interrupted.

## How it connects

The browser calls the same-origin proxy (`app/api/farms/[[...path]]/route.ts`), never the backend directly:

| Proxy route                                                  | Backend                                                                               |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `GET /api/farms/{farm}/cases`                                | `GET /v1/farms/{farm}/cases`                                                          |
| `GET /api/farms/{farm}/cases/{case}`                         | `GET /v1/cases/{case}`, answered only if the case belongs to `{farm}` (404 otherwise) |
| `GET /api/farms/{farm}/cases/{case}/submissions`             | Module 6 saved evidence                                                               |
| `GET /api/farms/{farm}/media/{media}`                        | Module 6 photo bytes (JPEG/PNG/WebP only, `nosniff`)                                  |
| `POST /api/farms/{farm}/cases/{case}/resolve` and `…/resume` | Module 5, after the same ownership check; same-origin JSON only                       |

[`lib/api/client.ts`](../../lib/api/client.ts) normalises case records (lists and context the backend defaults are always present) so views never meet missing fields. A 409 on close means the case changed; the view reloads it and says so.

## What remains

- **Answering requests:** each request currently says that sending from the app is coming next. The [evidence feature](../evidence/README.md) should add the action there and pass farm, palm, case and request IDs. It also needs a binary upload route in the proxy.
- **Conversation and notifications:** link the case to its [message thread](../conversation/README.md), and open cases from [notifications](../notifications/README.md).
- **Screening queue:** the queue could show a case marker per palm as well. The palm detail card already links to the case.

## Verify

Run `npm run typecheck`, `npm run build` and `npm run test:integration`. The integration tests cover the case routes, ownership checks and write guards. With cases in the database, also check:

- Desktop, phone width and keyboard.
- A case in each state, and a resolved case.
- A case URL under another farm shows "We couldn't find this case".
- **Show palm on map** reopens the right palm.

[Setup and checks](../../../docs/development.md)
