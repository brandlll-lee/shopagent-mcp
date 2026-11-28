# Spec 10 status

Complete. Local acceptance, [main-branch CI](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/46140008757), and hosted verification passed on 2026-11-28.

## Delivery

The catalogue contains 100 real Open Beauty Facts products and 100 variants. DeepSeek Flash extracts package structure, category, purpose, ingredient text, explicit attributes, and claims. Zod and evidence checks return bounded correction feedback. Recorded review controls publication.

The user authorized AI-assisted review of all 100 records. Each reference and publication decision records that method. References were frozen before this candidate's evaluation. They are not independent human ground truth.

The local review pages support source comparison, edits, reviewer attribution, saved progress, and JSON export. Publication requires every decision to match the source and candidate. D1 tests cover repeat publication, rollback, and unchanged stored checkout facts.

## Extraction results

The fixed run uses `deepseek-flash` through the official DeepSeek API. It contains 60 development records and 40 holdout records. The holdout ran once after the candidate was fixed.

| Measure                                          | Development | Holdout |
| ------------------------------------------------ | ----------- | ------- |
| Completed records                                | 60/60       | 40/40   |
| Format and evidence validation on first response | 60/60       | 39/40   |
| Format and evidence validation after correction  | 60/60       | 40/40   |
| Exact six-field match                            | 40/60       | 26/40   |
| Package match                                    | 59/60       | 39/40   |
| Category match                                   | 60/60       | 40/40   |
| Purpose match                                    | 60/60       | 40/40   |
| Ingredient text match                            | 60/60       | 39/40   |
| Attribute-set match                              | 41/60       | 27/40   |
| Claim-set match                                  | 60/60       | 39/40   |
| Original parser package match                    | 54/60       | 39/40   |
| Corrected parser package match                   | 54/60       | 39/40   |

All denominators include failed outputs. Exact matching ignores case and array order, but does not accept different wording. Some attribute mismatches are equivalent phrases. Others treat an ingredient such as `Parfum` as a named fragrance. The narrow reference vocabulary can also omit valid attributes. These figures do not measure independent human semantic accuracy.

Package matching improves from 93/100 to 98/100 across the full source set. It does not improve on the 40-record holdout. The sheet-package hierarchy fix has a separate deterministic test. This real source sample does not contain a sheet multipack.

The run made 102 API requests. One record needed two corrections. Returned usage totals 138,808 input tokens and 42,199 output tokens. Summed request duration is 198.7 seconds. These figures exclude earlier development experiments and shopping trials.

At the [published off-peak rates](https://api-docs.deepseek.com/quick_start/pricing), this token usage corresponds to an estimated USD 0.026–0.046. The range treats all input as cache hits or cache misses. It is an estimate, not a billing record.

The [reference freeze](./evidence/reference-freeze.json), [field scores](./evidence/extraction.json), [reference labels](./evidence/reference.json), [publication edits](./evidence/publication-review.json), and [102 trace events](./evidence/trace-events.json) retain the evidence. Raw attempts remain in `.local/spec10/704f2034cfd44fbc/`.

## Review findings

Publication review edited 37 records. This includes array order and wording normalization, not just factual corrections. Material corrections include `1.7 kg` misread as `1.7 g`, an omitted ingredient field, and an unsupported choice between mixed mass and volume measurements. Review edits do not improve the recorded model scores.

The published data follows the reviewed vocabulary. The reference labels have no second independent reviewer. A future model-quality claim needs a separate human audit and fresh evaluation records.

## Shopping and code checks

Four final shopping trials passed: two known tasks, through MCP and CLI, once per interface. They use isolated OpenCode with `deepseek/deepseek-flash`. The tests check budget and delivery constraints, package counts, source facts, and connected traces. They do not retest payment.

The configured GPT-6.1-Terra channel rejected the model before execution. Two early multipack trials lacked the required synthetic fixture. Their raw results are retained as environment evidence. The corrected harness verifies required products before model execution. The [attempt inventory](./evidence/attempts.json) separates these attempts from [final acceptance](./evidence/shopping.json).

| Check                              | Result                                          |
| ---------------------------------- | ----------------------------------------------- |
| TypeScript and D1 tests            | 106 passed                                      |
| Python tests                       | 62 passed                                       |
| Operator tests                     | 5 passed                                        |
| CLI tests                          | 18 passed                                       |
| Extraction runner and scorer tests | 9 passed                                        |
| Isolated CLI package check         | Passed                                          |
| Format, lint, and type checks      | Passed                                          |
| Worker build                       | Passed                                          |
| Browser review-page checks         | Passed                                          |
| Comment review                     | No new comments, suppressions, or open findings |
| Main CI and hosted release         | Passed                                          |

The [check record](./evidence/checks.json) contains the successful CI run and local log hashes. The [hosted verification](./evidence/hosted.json) records 100 feed variants across five pages, 12 MCP tools, cart locking, and exact checkout replay. The user-owned Spec06 edit stays outside this delivery.

## Scope

The public website remains a separate task. This delivery changes package output fields and adds the extraction workflow. It adds no shopping tool. Offers stay simulated. Stored order snapshots remain unchanged. Active drafts can require a refresh after catalogue facts change.
