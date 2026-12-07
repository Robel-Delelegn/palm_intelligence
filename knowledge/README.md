# Agricultural knowledge

**Status:** to build. Supplies reviewed date-palm sources for Module 5’s investigation and guidance.

## Why this belongs in the project

The investigator needs traceable agricultural support for its questions and recommendations. A curated collection makes it possible to explain where guidance came from and when the available sources do not support an answer.

## What to build

- A small collection of relevant date-palm inspection/research sources with permitted text or references.
- Metadata for each source: title, publisher, dates, URL, page/section, crop/geographic scope, usage rights and review status.
- Example questions with supporting passages, plus questions that should remain unanswered.

## How it connects

Agree on source and passage references with the [investigation contributor](../backend/app/modules/investigation_agent/README.md). Module 5 owns retrieval/model code; this folder supplies source records that the retriever can return with citations. Module 4 may use research when designing an evaluation, but a quotation alone does not validate a screening threshold.

Start with a few reviewed sources and plain structured metadata; no hosted search service is needed. Create subfolders as content is added.

**Completion:** another contributor can trace each example answer to a source and section, understand its limits, and build a mock retriever from the records.
