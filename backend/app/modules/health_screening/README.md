# Module 4 — Palm Health Screening

**Status:** planned module; this scaffold does not implement its behavior.

## Purpose

Turn indicators into explainable inspection priorities using configurable, versioned rules.

## Ownership

Screening profiles, screening results, rule explanations and the decision to request an investigation.

This module owns its persistence and business rules. Consumers use its public services, HTTP operations where needed, and shared event contracts. It must not query or modify another module’s private tables.

## Inputs

- Vegetation indices and observation quality from Module 3.
- A screening profile with rules, version and validation status.

## Outputs

- no_anomaly, warning, high_priority or insufficient_data, with triggered rules and reasons.
- An investigation trigger when the configured criteria require it.

## Implementation sequence

1. Evaluate quality before applying any inspection rule.
2. Implement configurable experimental rules and explicit threshold-boundary behavior.
3. Persist the profile version and rule evidence with each result.
4. Publish palm.flagged for qualifying results without duplicate side effects.

## Work independently

Use fixture index records and experimental profiles. Do not require satellite files, the UI or a model provider.

Agree on examples in [contracts/examples](../../../../contracts/examples/README.md) with the producer and consumer before implementing the boundary. Supply infrastructure and neighboring-module dependencies through replaceable interfaces.

## Verification focus

- Values below, equal to and above configured thresholds.
- Insufficient data, missing indicators, profile versioning and repeat processing.

## Completion criteria

A fixture observation produces the expected priority and explainable rule results; a qualifying result triggers one investigation event.

Before handoff, document actual startup/test commands, implemented operations and known limitations here. No runnable commands exist yet.

## Subfolders

- [api](api/README.md)
- [profiles](profiles/README.md)
- [repositories](repositories/README.md)
- [schemas](schemas/README.md)
- [services](services/README.md)
- [tests](tests/README.md)
