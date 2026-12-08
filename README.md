# PALM Intelligence

A farmer web app for monitoring date palms in Al Dhafra using imagery, field evidence and AI.

**Modules 1–4 have working prototypes. Module 5 has a working case workflow and an OpenAI vision adapter (requires a server API key). Modules 5 and 6 now have integrated farmer views for cases, photo evidence, conversations and notifications. Automatic conversation replies and reviewed knowledge retrieval remain to build.** Current RGB measurements and screening are experimental; validation with real multispectral imagery remains open.

| Module                                                                    | Status   | Responsibility                                      |
| ------------------------------------------------------------------------- | -------- | --------------------------------------------------- |
| [1. Registration](backend/app/modules/farm_registration/README.md)        | Working  | Farms, boundaries and manually marked palms         |
| [2. Image processing](backend/app/modules/satellite_processing/README.md) | Working  | Crown pixels, calibration and image quality         |
| [3. Spectral analysis](backend/app/modules/spectral_analysis/README.md)   | Working  | NDVI, NDRE, GNDVI and SAVI measurements             |
| [4. Screening](backend/app/modules/health_screening/README.md)            | Working  | Inspection priorities and rule evidence             |
| [5. AI investigation](backend/app/modules/investigation_agent/README.md)  | Workflow | Cases, evidence requests, findings and next actions |
| [6. Farmer interaction](backend/app/modules/farmer_interaction/README.md) | Backend  | Photos, conversations and notifications             |

Each module README explains why it exists, what remains to build, its inputs/outputs and how to verify the connection to neighboring systems. Choose any module and tell the group which one you are working on. [Frontend features](frontend/features/README.md) and [agricultural knowledge](knowledge/README.md) also need contributors.

[Setup and commands](docs/development.md) · [Contributing](docs/contributing/README.md) · [Architecture and next milestone](docs/README.md)
