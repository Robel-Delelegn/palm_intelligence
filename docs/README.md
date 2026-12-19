# How the systems connect

The [public demo](https://robel-delelegn.github.io/palm_intelligence/) uses GitHub Pages and a [Cloudflare Worker](../cloudflare/README.md). The [local setup](development.md) runs the web app with FastAPI and SQLite. Both follow the same path from a marked palm to an inspection.

## From a farm to an action

![How satellite readings and field evidence reach a care case](images/palm-data-flow.svg)

![How farms, palms, observations, flags and case records connect](images/palm-records.svg)

| System             | Why it exists                                            | Result consumed by the next system                                             |
| ------------------ | -------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Registration       | Establish which farm and palm a record refers to.        | Stable identity, coordinates and crown radius for processing and case context. |
| Image processing   | Isolate usable pixels for that palm.                     | Aligned bands, valid mask, quality and acquisition provenance.                 |
| Spectral analysis  | Turn those pixels into reproducible measurements.        | Index summaries linked to the observation.                                     |
| Screening          | Prioritize palms that warrant inspection.                | Explainable priority and a saved flag event.                                   |
| Investigation      | Decide what evidence is needed and what it supports.     | Case state, targeted requests, findings and next actions.                      |
| Farmer interaction | Reliably exchange evidence and messages with the farmer. | Saved submissions that resume cases, plus conversation and notifications.      |

## Inside the Python backend

When screening flags a palm, the investigator saves a snapshot of the observation that triggered the rule. Later measurements cannot overwrite the reason for that flag. A farmer can respond with evidence or ask a question in the conversation. The [investigator](../backend/app/modules/investigation_agent/services/openai_investigator.py) can request another observation, explain an earlier finding or propose a next step.

- [main.py](../backend/app/main.py) assembles services and HTTP routes. [analysis.py](../backend/app/analysis.py) coordinates Modules 1–3; [screening.py](../backend/app/screening.py) adapts saved observations for Module 4.
- Internal modules use public service interfaces and injected readers. They do not query each other’s private tables or need HTTP calls merely to run in one backend.
- The frontend calls its same-origin proxy, which forwards allowed operations to FastAPI. The farm-scoped care proxy also verifies ownership before exposing Module 5 global case routes; generated types cover both modules.
- [Contracts](../contracts/README.md) define shared records. Agree on example payloads before implementing unfinished producers and consumers.

## Ownership that must remain clear

Module 5 owns cases, evidence-request definitions and conclusions. Module 6 owns submitted media, message history and notification delivery. A successful upload does not itself complete a request; the investigator decides whether the evidence is sufficient.

Save state and pending events together, then deliver after commit. Consumers deduplicate retries, and waiting cases stop execution until evidence or a scheduled follow-up arrives. Preserve acquisition, capture and submission dates separately.

Authentication/farm access, migrations and durable background delivery still need shared implementations. Module 6 has a local file storage adapter behind a replaceable interface. Coordinate those boundaries with affected contributors and add folders when code exists. Video processing and a separate company dashboard are outside the current scope.

[Module guides](../backend/app/modules/README.md) · [Frontend guides](../frontend/features/README.md) · [Contributing](contributing/README.md) · [Setup and checks](development.md)
