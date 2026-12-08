# Frontend features

Choose a feature and follow its README. All features belong to the same farmer application.

| Feature                                    | Status   | Purpose                                        |
| ------------------------------------------ | -------- | ---------------------------------------------- |
| [Farms](farms/README.md)                   | Working  | Registration, palm marking and map             |
| [Palms](palms/README.md)                   | Working  | Selected palm, measurements and rule evidence  |
| [Screening](screening/README.md)           | Working  | Priority queue and map filters                 |
| [Investigations](investigations/README.md) | Working  | Case status, findings and requests             |
| [Evidence](evidence/README.md)             | To build | Photo submission and saved gallery (API ready) |
| [Conversation](conversation/README.md)     | To build | Persistent case messages                       |
| [Notifications](notifications/README.md)   | To build | In-app requests and read state                 |

The map and palm views use Modules 1–4. Investigation detail uses Module 5. Evidence, conversation and notifications use Module 6, which exchanges requests and submissions with Module 5. Each guide explains the navigation context and record references it must preserve.

Agree on shared fixtures with backend contributors and use mock adapters during development. New APIs need matching proxy routes and generated types. Coordinate changes to shared navigation, styles and API code.

[Setup and checks](../../docs/development.md)
