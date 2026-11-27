# Spec 09 Status

| Field                   | Value                                                        |
| ----------------------- | ------------------------------------------------------------ |
| Status                  | In Progress                                                  |
| Updated                 | 2026-11-27                                                   |
| Baseline revision       | `3f86c13fecb80115479d863b3c620d0edf7c405e`                   |
| Implementation revision | `60023c7`                                                    |
| Requirements            | [spec.md](./spec.md)                                         |
| Design                  | [design.md](./design.md)                                     |
| Sources                 | [research.md](./research.md)                                 |
| Dependencies            | Existing local Worker and evaluation/provider/Sandbox access |

## Current delivery

Implemented the twelve-operation CLI, its bounded evaluation adapter, isolated package checks, and bilingual instructions. Named commands and generic calls share the existing REST path. The package has no runtime dependencies.

The user approved full implementation and scoped Sandbox evaluation. Preserve the existing Spec06 working-tree edit.

## Implementation sequence

| Step                    | Completion condition                                                                             | State       |
| ----------------------- | ------------------------------------------------------------------------------------------------ | ----------- |
| Review requirements     | User approves command scope, differences and acceptance set                                      | Complete    |
| Freeze candidate inputs | Six task IDs, oracles, interface instructions and model settings recorded                        | Complete    |
| TDD                     | Parsing, route, credential, uncertainty, process and package tests fail for the missing behavior | Complete    |
| CLI                     | Named commands and generic calls use one verified REST path                                      | Complete    |
| EDD adapter             | Bounded tool executes the actual CLI and reuses existing observations/scorers                    | Complete    |
| Acceptance              | Twelve valid passes per interface; required fault and trace checks pass                          | In Progress |
| Documentation           | English/Chinese instructions and local installation are verified                                 | Complete    |
| Delivery                | Approved commits reach main; actual CI passes; redacted evidence linked                          | In Progress |

## Verification

| Check                                                                        | Result                                                                                                                                                                        |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Draft links, command/route coverage, IDs, scope and planned trial arithmetic | PASS: four English files; local links resolve; twelve current operations covered; nine requirements mapped to ten acceptance cases; six source goals exist; 24 planned trials |
| CLI deterministic tests                                                      | PASS: 18 CLI/bridge tests                                                                                                                                                     |
| Isolated packed installation                                                 | PASS: isolated installation, help/version and real HTTP request                                                                                                               |
| Existing integration checks                                                  | PASS: 93 TypeScript, 61 Python and four operator/reader tests; build passed                                                                                                   |
| Paired Agent trials: 6 goals x 2 repetitions x 2 interfaces                  | In progress; 24 planned                                                                                                                                                       |
| Main-branch CI for implementation                                            | PASS: [run 45980343253](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45980343253), revision `d0cc613`                                                           |

The [check record](./evidence/checks.json) records totals and local log hashes. Agent acceptance uses a frozen source, task and scorer candidate.

## Implementation evidence

- The initial CLI test failed with `ERR_MODULE_NOT_FOUND`, before the executable existed.
- A response-stream failure test exposed uncertainty classified as a JSON error. The corrected transport reports `transport_uncertain`; its regression test passes.
- CLI and bridge checks passed 18 tests. The existing 93 TypeScript tests, 61 Python tests, four operator/reader tests, and package installation smoke are checked separately. Final totals are recorded after the complete check.
- The first CLI catalogue pilot performed `search_products` and `get_product`, then hit an evaluation context error. Its result remains invalid. A fixture-context regression test now covers that missing field.
- The CLI L04 pilot passed with a real dropped post-commit REST response, one retained checkout and connected trace. It is separate from the 24-trial acceptance batch.
- Acceptance uses a separate `.local/spec09/state` D1 store with the existing evaluation seed. The regular local database remains intact.

## Acceptance findings

The first full candidate passed MCP multipack, CLI multipack, and MCP budget/delivery. CLI budget/delivery then received a model-provider quota error. The runtime produced no usable final answer. This execution is invalid, and the remaining twenty trials were not executed. The report has 24 planned slots, three passes, and twenty-one invalid/unexecuted slots. The user was asked to restore their existing configured provider balance. No provider configuration was changed.

After quota restoration, the same candidate passed 21 trials and failed one valid trial with `quote_missing`. One further trial was invalid because the model channel rejected certificate verification; the final trial was unexecuted. The [quote guidance review](./evidence/quote-guidance-review.json) records the valid failure and its candidate. The [retained trace](./evidence/traces/mcp-L05-quote-review.json) shows the successful cart edit without a quote request.

The returned cart had a merchandise subtotal and a null payable total. The Agent presented the subtotal as an updated total. MCP descriptions and CLI help now state that the delivered total must come from `quote_cart`. No business calculation, result schema, task, or grader changed. A new full paired batch is running against the revised candidate.

The independent L04 CLI pilot is not added to the full acceptance score. Evidence under `evidence/` records each attempt separately. Spec09 cannot be marked complete until all required Agent checks pass.
