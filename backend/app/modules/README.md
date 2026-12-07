# Six independently owned modules

Modules 1–4 run locally. Module 5 and Module 6's interaction backend remain scaffolds. The single farmer web app already presents registration, measurements and experimental screening.

Start with the [contributor guide](../../../docs/contributing/README.md), choose any module, and tell the group which one you are working on. Follow its README for the implementation plan:

| Module                                                    | Current status                                   | Suggested starting point                         |
| --------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------ |
| [1. Registration](farm_registration/README.md)            | Working local registration and editing           | farm-scoped single-palm lookup                   |
| [2. Satellite processing](satellite_processing/README.md) | RGB prototype and calibrated GeoTIFF extraction  | acquisition/quality fixtures and verified intake |
| [3. Spectral analysis](spectral_analysis/README.md)       | Four indices with persisted summaries            | numerical reference cases                        |
| [4. Screening](health_screening/README.md)                | Versioned rules, evidence, priorities and outbox | investigation handoff contract and fixture       |
| [5. Investigation](investigation_agent/README.md)         | Not implemented                                  | persistent case and pause/resume loop            |
| [6. Farmer interaction](farmer_interaction/README.md)     | Evidence/messages/notifications not implemented  | photo evidence upload/retrieval                  |

Each guide identifies existing code, open tasks, inputs/outputs, independent development substitutes and acceptance checks. Investigations and farmer interaction are the next integration milestone, but contributors can choose any module and work on its unfinished parts.

Use public services, injected readers and versioned contracts. Each module owns its records and rules; shared application wiring composes them. Do not access another module's private tables. Coordinate changes to `app/main.py`, CLI initialization, contracts, database migrations and shared event/storage infrastructure before editing them concurrently.
