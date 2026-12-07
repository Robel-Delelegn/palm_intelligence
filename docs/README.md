# Architecture and next steps

One farmer web application connects to one modular FastAPI backend. Modules can be developed independently through public interfaces and fixtures; separate deployments are not required.

**Flow:** registration → image processing → indices → screening → investigation ↔ farmer evidence.

Modules 1–4 work locally. The next milestone is a flagged palm becoming a saved case, a photo request, a farmer submission and a supported finding. Modules 5 and 6 and their frontend views complete that loop.

## Integration rules

- Each module owns its records; consumers use public services, not private SQL tables.
- Module 5 owns cases, requests and conclusions. Module 6 owns submitted media, messages and notification delivery.
- Agree on [contracts](../contracts/README.md) before integrating. Use fake adapters for unfinished dependencies.
- Save state and pending events durably; consumers tolerate retries. Waiting investigations stop execution and resume on evidence or a scheduled job.
- Preserve acquisition, capture and submission dates separately. Keep experimental results and uncertain findings identifiable.

Shared authentication, farm authorization, migrations, storage and durable delivery still need implementation. Add their folders when code exists. Video analysis, automatic palm detection and a separate company dashboard are outside the initial milestone.

[Contributing](contributing/README.md) · [Development commands](development.md) · [Measurement method](measurements.md)
