# How the systems connect

PALM Intelligence has one farmer web app and one modular FastAPI backend. Each module owns a distinct responsibility and can be developed against fixtures; they share application wiring rather than requiring separate servers.

For a visual introduction to the farmer's journey, read the [illustrated walkthrough in Arabic and English (PDF)](PALM-Check-in-2.pdf).

## From a farm to an action

```mermaid
flowchart LR
    R["1. Registration"] --> P["2. Image processing"]
    P --> V["3. Spectral indices"]
    V --> S["4. Screening"]
    S -- "flag event" --> A["5. Investigation"]
    A -- "request or finding" --> F["6. Farmer interaction"]
    F -- "evidence" --> A
    F -. "messages: consumer pending" .-> A
    F -- "photos, conversation, notifications" --> U["Farmer app"]
    U -- "submission" --> F
```

Modules 1–4 and their farmer views work locally. Module 5 receives flag events and runs its case workflow with a placeholder investigator. Module 6 saves photo evidence and delivers it to Module 5, and keeps conversations and notifications. The farmer app now includes the investigation, evidence, conversation and notification views. The farmer app already uses registration, analysis and screening APIs; the diagram highlights the processing and investigation chain.

| System             | Why it exists                                            | Result consumed by the next system                                             |
| ------------------ | -------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Registration       | Establish which farm and palm a record refers to.        | Stable identity, coordinates and crown radius for processing and case context. |
| Image processing   | Isolate usable pixels for that palm.                     | Aligned bands, valid mask, quality and acquisition provenance.                 |
| Spectral analysis  | Turn those pixels into reproducible measurements.        | Index summaries linked to the observation.                                     |
| Screening          | Prioritize palms that warrant inspection.                | Explainable priority and a saved flag event.                                   |
| Investigation      | Decide what evidence is needed and what it supports.     | Case state, targeted requests, findings and next actions.                      |
| Farmer interaction | Reliably exchange evidence and messages with the farmer. | Saved submissions that resume cases, plus conversation and notifications.      |

## The connected workflow

A farmer marks palm P017. Processing samples its crown, analysis calculates indices, and screening saves a priority with rule evidence. Module 5 then opens a case and requests a crown photo. Module 6 makes the request available in the app, saves the farmer’s upload and delivers an evidence event. Module 5 resumes that case and saves a supported next action or asks for more information. The app shows the result under the same palm.

The backend for this whole flow works: case creation, evidence exchange, findings and notifications. Still missing are a model-backed investigator and Module 5 reading farmer messages. The current RGB rules demonstrate this software flow and do not validate a disease diagnosis.

## Where the integration belongs

- [main.py](../backend/app/main.py) assembles services and HTTP routes. [analysis.py](../backend/app/analysis.py) coordinates Modules 1–3; [screening.py](../backend/app/screening.py) adapts saved observations for Module 4.
- Internal modules use public service interfaces and injected readers. They do not query each other’s private tables or need HTTP calls merely to run in one backend.
- The frontend calls its same-origin proxy, which forwards allowed operations to FastAPI. The farm-scoped care proxy also verifies ownership before exposing Module 5 global case routes; generated types cover both modules.
- [Contracts](../contracts/README.md) define shared records. Agree on example payloads before implementing unfinished producers and consumers.

## Ownership that must remain clear

Module 5 owns cases, evidence-request definitions and conclusions. Module 6 owns submitted media, message history and notification delivery. A successful upload does not itself complete a request; the investigator decides whether the evidence is sufficient.

Save state and pending events together, then deliver after commit. Consumers deduplicate retries, and waiting cases stop execution until evidence or a scheduled follow-up arrives. Preserve acquisition, capture and submission dates separately.

Authentication/farm access, migrations and durable background delivery still need shared implementations. Module 6 has a local file storage adapter behind a replaceable interface. Coordinate those boundaries with affected contributors and add folders when code exists. Video processing, automatic palm detection and a separate company dashboard are later scope.

[Module guides](../backend/app/modules/README.md) · [Frontend guides](../frontend/features/README.md) · [Contributing](contributing/README.md) · [Setup and checks](development.md)
