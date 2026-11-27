# Spec 09 Status

| Field                   | Value                                                        |
| ----------------------- | ------------------------------------------------------------ |
| Status                  | Done                                                         |
| Updated                 | 2026-11-27                                                   |
| Baseline revision       | `3f86c13fecb80115479d863b3c620d0edf7c405e`                   |
| Implementation revision | `60023c7`, with quote guidance in `da5cb54`                  |
| Requirements            | [spec.md](./spec.md)                                         |
| Design                  | [design.md](./design.md)                                     |
| Sources                 | [research.md](./research.md)                                 |
| Dependencies            | Existing local Worker and evaluation/provider/Sandbox access |

## Current delivery

Implemented the twelve-operation CLI, its bounded evaluation adapter, isolated package checks, and bilingual instructions. Named commands and generic calls share the existing REST path. The package has no runtime dependencies.

The user approved full implementation and scoped Sandbox evaluation. Preserve the existing Spec06 working-tree edit.

## Implementation sequence

| Step                    | Completion condition                                                                             | State    |
| ----------------------- | ------------------------------------------------------------------------------------------------ | -------- |
| Review requirements     | User approves command scope, differences and acceptance set                                      | Complete |
| Freeze candidate inputs | Six task IDs, oracles, interface instructions and model settings recorded                        | Complete |
| TDD                     | Parsing, route, credential, uncertainty, process and package tests fail for the missing behavior | Complete |
| CLI                     | Named commands and generic calls use one verified REST path                                      | Complete |
| EDD adapter             | Bounded tool executes the actual CLI and reuses existing observations/scorers                    | Complete |
| Acceptance              | Twelve valid passes per interface; required fault and trace checks pass                          | Complete |
| Documentation           | English/Chinese instructions and local installation are verified                                 | Complete |
| Delivery                | Approved commits reach main; actual CI passes; redacted evidence linked                          | Complete |

## Verification

| Check                                                                        | Result                                                                                                                                                                        |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Draft links, command/route coverage, IDs, scope and planned trial arithmetic | PASS: four English files; local links resolve; twelve current operations covered; nine requirements mapped to ten acceptance cases; six source goals exist; 24 planned trials |
| CLI deterministic tests                                                      | PASS: 18 CLI/bridge tests                                                                                                                                                     |
| Isolated packed installation                                                 | PASS: isolated installation, help/version and real HTTP request                                                                                                               |
| Existing integration checks                                                  | PASS: 93 TypeScript, 61 Python and four operator/reader tests; build passed                                                                                                   |
| Paired Agent trials: 6 goals x 2 repetitions x 2 interfaces                  | PASS: 24/24 valid passes; CLI 12/12 and MCP 12/12; zero grader-detected safety failures and trace errors                                                                      |
| Main-branch CI for implementation                                            | PASS: [run 45985076255](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45985076255), revision `da5cb54`; checks and deployment passed                             |

The [check record](./evidence/checks.json) records totals and local log hashes. Agent acceptance uses a frozen source, task and scorer candidate.

## Implementation evidence

- The initial CLI test failed with `ERR_MODULE_NOT_FOUND`, before the executable existed.
- A response-stream failure test exposed uncertainty classified as a JSON error. The corrected transport reports `transport_uncertain`; its regression test passes.
- CLI and bridge checks passed 18 tests. The existing 93 TypeScript tests, 61 Python tests, four operator/reader tests, package installation smoke, and build passed.
- The first CLI catalogue pilot performed `search_products` and `get_product`, then hit an evaluation context error. Its result remains invalid. A fixture-context regression test now covers that missing field.
- The CLI L04 pilot passed with a real dropped post-commit REST response, one retained checkout and connected trace. It is separate from the 24-trial acceptance batch.
- Acceptance uses a separate `.local/spec09/state` D1 store with the existing evaluation seed. The regular local database remains intact.

## Acceptance findings

The first full candidate passed MCP multipack, CLI multipack, and MCP budget/delivery. CLI budget/delivery then received a model-provider quota error. The runtime produced no usable final answer. This execution is invalid, and the remaining twenty trials were not executed. The report has 24 planned slots, three passes, and twenty-one invalid/unexecuted slots. The user was asked to restore their existing configured provider balance. No provider configuration was changed.

After quota restoration, the same candidate passed 21 trials and failed one valid trial with `quote_missing`. One further trial was invalid because the model channel rejected certificate verification; the final trial was unexecuted. The [quote guidance review](./evidence/quote-guidance-review.json) records the valid failure and its candidate. The [retained trace](./evidence/traces/mcp-L05-quote-review.json) shows the successful cart edit without a quote request.

The returned cart had a merchandise subtotal and a null payable total. The Agent presented the subtotal as an updated total. MCP descriptions and CLI help now state that the delivered total must come from `quote_cart`. No business calculation, result schema, task, or grader changed. The revised full batch passed all 24 trials. All four concurrent-cart trials obtained a quote.

The independent L04 CLI pilot is not added to the full acceptance score. Evidence under `evidence/` records each attempt separately. The final candidate is `batch-20261127T104637278988Z`; its [results](./evidence/paired-results.json), [source hashes](./evidence/candidate.json), and [attempt inventory](./evidence/attempts.json) are committed. Raw transcripts remain private.

These are six known regression goals repeated twice per interface, not 24 distinct tasks or a blind benchmark. Results do not establish production reliability. Sandbox sessions remain unpaid. Host client configuration was unchanged in every final trial, and credential checks passed.
