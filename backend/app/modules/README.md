# Six independently owned modules

Modules 1–4 run locally. Module 5 and Module 6's interaction backend remain scaffolds. The single farmer web app already presents registration, measurements and experimental screening.

Start with the [contributor task board](../../../docs/contributing/README.md), claim a task in the group, then follow its guide:

| Module                                                    | Current status                                   | First contributor task                               |
| --------------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------- |
| [1. Registration](farm_registration/README.md)            | Working local registration and editing           | R1: farm-scoped single-palm lookup                   |
| [2. Satellite processing](satellite_processing/README.md) | RGB prototype and calibrated GeoTIFF extraction  | I1: acquisition/quality fixtures and verified intake |
| [3. Spectral analysis](spectral_analysis/README.md)       | Four indices with persisted summaries            | V1: numerical reference cases                        |
| [4. Screening](health_screening/README.md)                | Versioned rules, evidence, priorities and outbox | S1: investigation handoff contract and fixture       |
| [5. Investigation](investigation_agent/README.md)         | Not implemented                                  | A1: persistent case and pause/resume loop            |
| [6. Farmer interaction](farmer_interaction/README.md)     | Evidence/messages/notifications not implemented  | F1: photo evidence upload/retrieval                  |

Each guide identifies existing code, open tasks, inputs/outputs, independent development substitutes and acceptance checks. A1 and F1 are the next main backend work; a teammate can take a smaller task within another module.

Use public services, injected readers and versioned contracts. Each module owns its records and rules; shared application wiring composes them. Do not access another module's private tables. Coordinate changes to `app/main.py`, CLI initialization, contracts, database migrations and shared event/storage infrastructure before editing them concurrently.
