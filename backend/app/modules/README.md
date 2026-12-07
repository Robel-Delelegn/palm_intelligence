# Backend modules

Choose any module and follow its README. Modules 1–4 work locally; module 5 has its case workflow with a placeholder investigator; module 6 is planned.

| Module                                                 | Remaining work                                                        |
| ------------------------------------------------------ | --------------------------------------------------------------------- |
| [Registration](farm_registration/README.md)            | Single-palm lookup, file imports and farm ownership                   |
| [Satellite processing](satellite_processing/README.md) | Verified imagery intake, quality evaluation and background processing |
| [Spectral analysis](spectral_analysis/README.md)       | Independent numerical validation and future index layers              |
| [Health screening](health_screening/README.md)         | Investigation handoff, validated profiles and freshness checks        |
| [AI investigation](investigation_agent/README.md)      | Model-backed investigator, knowledge retrieval and background jobs    |
| [Farmer interaction](farmer_interaction/README.md)     | Photo evidence, conversations and notifications                       |

Read the [system flow](../../../docs/README.md) to see how one registered palm becomes an observation, priority, investigation and farmer action. Each module guide specifies what it receives, what it returns and who consumes it.

Each module owns its records and rules. Connect through public services and agreed contracts; use fixtures when another module is unfinished. Add implementation folders when they contain code.

[Contributing](../../../docs/contributing/README.md) · [Setup and checks](../../../docs/development.md)
