# Module 5 — Agentic AI Investigation

**Status:** planned module; this scaffold does not implement its behavior.

## Purpose

Manage an evidence-based investigation from the initial screening alert through recommendations and follow-up.

## Ownership

Investigations, evidence-request definitions, hypotheses, recommendations, follow-ups and tool execution logs.

This module owns its persistence and business rules. Consumers use its public services, HTTP operations where needed, and shared event contracts. It must not query or modify another module’s private tables.

## Inputs

- Flagged screening results and authoritative palm/observation data.
- Farmer evidence and messages, curated guidance and specialist observations when available.

## Outputs

- Persistent case state, targeted evidence requests and agent replies.
- Distinct observations, hypotheses, missing evidence, recommendations, reports and follow-up tasks.

## Implementation sequence

1. Create one case for a qualifying screening event and retrieve its data through public module interfaces.
2. Implement validated backend tools and a persistent investigation state machine.
3. Connect a multimodal model and curated retrieval through replaceable adapters.
4. Save and stop while awaiting evidence; resume on relevant events.
5. Support inconclusive outcomes, documented dismissal, specialist escalation and follow-up.

## Work independently

Use fixture screening records, a fake model/tool adapter and sample evidence. Add real model calls only after the workflow is testable.

Agree on examples in [contracts/examples](../../../../contracts/examples/README.md) with the producer and consumer before implementing the boundary. Supply infrastructure and neighboring-module dependencies through replaceable interfaces.

## Verification focus

- Create/pause/resume behavior and correct palm/case context.
- Duplicate triggers, invalid tool arguments and missing evidence.
- Unsupported diagnoses, temporal mismatches, normal-looking photos and documented false-alarm scenarios.

## Completion criteria

A flag leads to a relevant request, the case pauses and resumes after evidence, and supported findings and a next action are saved.

Before handoff, document actual startup/test commands, implemented operations and known limitations here. No runnable commands exist yet.

## Subfolders

- [api](api/README.md)
- [repositories](repositories/README.md)
- [retrieval](retrieval/README.md)
- [schemas](schemas/README.md)
- [services](services/README.md)
- [tests](tests/README.md)
- [tools](tools/README.md)
- [workflows](workflows/README.md)
