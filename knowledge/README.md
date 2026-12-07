# Curated agricultural sources

**Status:** source collection and provenance records are not implemented. This is an independent research contribution that supports the investigation module’s model and retrieval integration.

[Contributor guide](../docs/contributing/README.md) · [Investigation guide](../backend/app/modules/investigation_agent/README.md)

## First deliverable

A small reviewed set of date-palm inspection sources with enough metadata for the investigation module to cite and retrieve them responsibly. Start with a handful of relevant authoritative sources rather than a large unreviewed collection.

## Checklist

- [ ] Agree with the investigation contributor on a source ID and passage/section reference format before creating an index.
- [ ] Record title, publisher/author, publication/update/access dates, canonical URL, relevant pages/sections, geographic/crop scope, usage rights and review status.
- [ ] Separate supported observations/inspection advice from hypotheses or claims requiring further validation.
- [ ] Document limitations and conflicting guidance. Preserve distinctions between current field evidence and historical imagery.
- [ ] Provide a few example questions with the passages that support an answer, plus questions the collection cannot answer.
- [ ] Store permitted source material or references under the folders below. Do not commit unlicensed full-text copies or private farmer data.

## Ownership and completion

Research/source files live here; retrieval/model code belongs to Module 5. Do not change screening thresholds based only on a retrieved passage: their documented evaluation and validation belongs to the screening module.

Done when another contributor can trace each example answer to a source and section, check its scope/date/rights, and see which questions should remain unanswered. The investigation contributor should be able to build a mock retriever from the agreed records without choosing a hosted vector database first. Include source review notes and outstanding uncertainties in the PR.

- [agricultural_research](agricultural_research/README.md): relevant research and references.
- [pest_guidance](pest_guidance/README.md): reviewed inspection/pest guidance.
- [source_metadata](source_metadata/README.md): the shared provenance records.
