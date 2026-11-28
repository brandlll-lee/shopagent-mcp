# Spec 10: Product extraction and review

## Outcome

Extract product facts from 100 fixed Open Beauty Facts records with DeepSeek Flash. Validate each candidate, request bounded corrections, and require a recorded review of the result before publication. Measure extraction against separately reviewed references. Keep the existing shopping interfaces and order history usable.

Status: Complete. Implemented and verified on 2026-11-28. See [acceptance evidence](./status.md).

## Requirements

1. Preserve 100 distinct real source records, including the current 30 barcodes. Record the export digest, selection method, source fields, and fixed development and holdout membership. Keep related product names in the same split. Identify missing source coverage. Synthetic parser tests remain separate.
2. Represent a sales package with `size.value`, `size.unit`, `pack_quantity`, and computed `total_quantity`. Units are `ml`, `g`, or `piece`. Preserve the package hierarchy for `2 x 50 sheets`. Unknown or mixed packages remain unknown. Cart quantity continues to count sales packages.
3. Extract package facts, category, purpose, source ingredient text, explicit variant attributes, and explicit source claims. Preserve evidence for extracted facts. Treat product text as untrusted data. Keep source identifiers and simulated offers outside model control.
4. Use a direct HTTPS request to the official DeepSeek endpoint with `deepseek-flash` and JSON output. Reuse the installed Zod library. Do not change local Agent configuration. Read credentials only inside the process. Never put credentials in prompts, command arguments, artifacts, or logs.
5. Validate external data before use. Return field paths and rules to the model after a content error. Permit an initial response and at most two corrections. Record transport failures separately. Save completed records and resume without repeating them when source, prompt, schema, and model settings match.
6. Generate a local HTML review page. Show source, evidence, editable candidate, and validation findings. Export reference labels or publication decisions as JSON. Require a named reviewer and an explicit human or AI-assisted review method and bind each decision to the source and candidate digest. Do not represent AI-assisted decisions as independent human approval.
7. Keep reference labeling separate from candidate publication review. Do not display model candidates in the reference page. Use 60 development records and 40 holdout records. Report actual split coverage. Score first and final outputs separately. Keep failures in denominators. A reference gap is not a correct unknown answer.
8. Compare the existing quantity parser, its package-preserving correction, and the LLM on common fields. Report field precision, coverage, unknown handling, exact-record correctness, corrections, tokens, latency, and reviewer changes. Report unsupported baseline fields separately. Do not score manual category mappings as automatic extraction.
9. Publish only a complete, validated review export. Preserve existing IDs and offers. Use a transaction to update products and search facts. Repeated publication must converge. Keep stored checkout and payment snapshots unchanged. Update all affected contracts, feed output, fixtures, documentation, and scorers.
10. Record extraction attempts as structured events with a run ID, record ID, attempt, durations, outcome, and artifact hashes. Retain source and model outputs in the local run directory. Publish only public source data and redacted acceptance evidence.

## Acceptance

| ID    | Required evidence                                                         |
| ----- | ------------------------------------------------------------------------- |
| AC-01 | 100 distinct source records with reproducible selection and a 60/40 split |
| AC-02 | Parser and schema tests preserve multipack hierarchy and unknown values   |
| AC-03 | Real API extraction attempts with model and input hashes recorded         |
| AC-04 | Correction, retry limit, transport failure, and resume tests              |
| AC-05 | Browser verification of reference and publication review pages            |
| AC-06 | Publication rejects missing, stale, invalid, or unreviewed decisions      |
| AC-07 | D1 integration tests preserve cart ownership and stored order facts       |
| AC-08 | Reviewed reference evaluation and a real shopping regression              |
| AC-09 | English specification, bilingual usage instructions, and passing main CI  |

The user authorized AI-assisted reference labeling and publication review on 2026-11-28. Record that method on every decision. Freeze references before candidate comparison. The result does not constitute independent human evaluation.

## Boundary

The public documentation website is a separate task. This Spec adds no public MCP tool, Agent framework, model router, vector database, automatic product grouping, or image extraction. Source claims remain claims, not verified efficacy. Prices and stock remain simulated.

## Sources

- [Tanatasa role](https://tanatasa.sg/career/ai-engineer-remote)
- [Shopify product understanding](https://shopify.engineering/leveraging-multimodal-llms)
- [Shopify catalogue evaluation](https://shopify.engineering/catalog-clustering)
- [LangExtract source grounding](https://github.com/google/langextract)
- [DeepSeek JSON output](https://api-docs.deepseek.com/guides/json_mode)
- [Pydantic output validation](https://pydantic.dev/docs/ai/core-concepts/output/)
