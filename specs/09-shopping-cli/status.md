# Spec 09 Status

| Field                   | Value                                                        |
| ----------------------- | ------------------------------------------------------------ |
| Status                  | In Progress                                                  |
| Updated                 | 2026-11-27                                                   |
| Baseline revision       | `3f86c13fecb80115479d863b3c620d0edf7c405e`                   |
| Implementation revision | In progress                                                  |
| Requirements            | [spec.md](./spec.md)                                         |
| Design                  | [design.md](./design.md)                                     |
| Sources                 | [research.md](./research.md)                                 |
| Dependencies            | Existing local Worker and evaluation/provider/Sandbox access |

## Current delivery

Drafted the CLI interface, boundary ownership, package scope, evaluation adapter, acceptance cases and paired trial count. Read the two requested design principles and Tanatasa's official CLI documentation and published package source. Reviewed the current REST adapters and evaluation execution path.

The user approved full implementation and scoped Sandbox evaluation. Preserve the existing Spec06 working-tree edit.

## Implementation sequence

| Step                    | Completion condition                                                                             | State       |
| ----------------------- | ------------------------------------------------------------------------------------------------ | ----------- |
| Review requirements     | User approves command scope, differences and acceptance set                                      | Complete    |
| Freeze candidate inputs | Six task IDs, oracles, interface instructions and model settings recorded                        | Not started |
| TDD                     | Parsing, route, credential, uncertainty, process and package tests fail for the missing behavior | Not started |
| CLI                     | Named commands and generic calls use one verified REST path                                      | Not started |
| EDD adapter             | Bounded tool executes the actual CLI and reuses existing observations/scorers                    | Not started |
| Acceptance              | Twelve valid passes per interface; required fault and trace checks pass                          | Not started |
| Documentation           | English/Chinese instructions and local installation are verified                                 | Not started |
| Delivery                | Approved commits reach main; actual CI passes; redacted evidence linked                          | Not started |

## Verification

| Check                                                                        | Result                                                                                                                                                                        |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Draft links, command/route coverage, IDs, scope and planned trial arithmetic | PASS: four English files; local links resolve; twelve current operations covered; nine requirements mapped to ten acceptance cases; six source goals exist; 24 planned trials |
| CLI deterministic tests                                                      | NOT RUN                                                                                                                                                                       |
| Isolated packed installation                                                 | NOT RUN                                                                                                                                                                       |
| Existing integration checks                                                  | NOT RUN                                                                                                                                                                       |
| Paired Agent trials: 6 goals x 2 repetitions x 2 interfaces                  | NOT RUN; 24 planned                                                                                                                                                           |
| Main-branch CI for implementation                                            | NOT RUN                                                                                                                                                                       |

Draft checks validate the plan only. They do not establish runtime behavior. Record implementation failures and subsequent repairs separately when implementation starts.

## Implementation evidence

- The initial CLI test failed with `ERR_MODULE_NOT_FOUND`, before the executable existed.
- A response-stream failure test exposed uncertainty classified as a JSON error. The corrected transport reports `transport_uncertain`; its regression test passes.
- CLI and bridge checks passed 18 tests. The existing 93 TypeScript tests, 61 Python tests, four operator/reader tests, and package installation smoke are checked separately. Final totals are recorded after the complete check.
- The first CLI catalogue pilot performed `search_products` and `get_product`, then hit an evaluation context error. Its result remains invalid. A fixture-context regression test now covers that missing field.
- The CLI L04 pilot passed with a real dropped post-commit REST response, one retained checkout and connected trace. It is separate from the 24-trial acceptance batch.
- Acceptance uses a separate `.local/spec09/state` D1 store with the existing evaluation seed. The regular local database remains intact.

## Acceptance interruption

The first full candidate passed MCP multipack, CLI multipack, and MCP budget/delivery. CLI budget/delivery then received a model-provider quota error. The runtime produced no usable final answer. This execution is invalid, and the remaining twenty trials were not executed. The report has 24 planned slots, three passes, and twenty-one invalid/unexecuted slots. The user was asked to restore their existing configured provider balance. No provider configuration was changed.

The independent L04 CLI pilot passed before this candidate. It is not added to the full acceptance score. Evidence under `evidence/` records the incomplete candidate and retained attempt counts. Spec09 cannot be marked complete until all required Agent checks pass.
