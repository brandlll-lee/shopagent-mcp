# Source Record

Checked on 2026-11-27. Official pages were read through Exa. Published CLI source was inspected from the official npm package. The local baseline is `3f86c13fecb80115479d863b3c620d0edf7c405e`.

## Requested design principles

- [Subtract Before You Add](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-subtract-before-you-add/SKILL.md): remove redundant structure before construction; design for observed use; avoid speculative parsing and validation.
- [Boundary Discipline](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-boundary-discipline/SKILL.md): parse external values at boundaries; trust internal types; keep transport adapters thin.

Applied here through one request conversion, one network boundary, reused business functions and scorers, and a bounded evaluation execution tool. These principles do not justify removing server checks at an untrusted network boundary.

## Tanatasa sources

| Source                                                                                   | Observation                                                                                                                    | Design consequence                                                             |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| [CLI reference](https://github.com/tanatasa-ai/tanatasa/blob/main/docs/cli.md)           | Node CLI calls REST, uses JSON output, accepts JSON/file/stdin, and keeps credentials in environment variables                 | Use the same transport structure and input forms                               |
| [Published package](https://www.npmjs.com/package/@tanatasa/cli)                         | Latest registry version was `1.2.0`; its executable uses built-in routes, `fetch`, redirect rejection and a 60-second deadline | Use built-in route metadata and standard Node functions                        |
| [GitHub CLI package](https://github.com/tanatasa-ai/tanatasa/blob/main/cli/package.json) | GitHub main still reports CLI `1.1.0`                                                                                          | Do not treat the repository documentation as an exact latest-release inventory |
| [Live tool manifest](https://tanatasa.sg/agent/v1/tools)                                 | Lists current shopping operations and schemas                                                                                  | Align names only where ShopAgent already implements the operation              |
| [Shopping guide](https://tanatasa.sg/ai-agent-docs)                                      | REST, MCP and CLI serve the same shopping flow                                                                                 | Keep the existing backend as the authority                                     |

Checked GitHub main: `a378971848d2cd0ef55d1aa9248c3d924766c546`, dated 2026-10-31. Published CLI `1.2.0` includes `search-batch`, `buy`, and a generic `call`. Its known routes avoid a discovery request for each business command. Unknown generic operations can use its remote manifest. ShopAgent will reject unknown operations instead because it has twelve fixed operations and no live REST manifest.

Tanatasa's public CLI package is dependency-free. Its source uses a local command parser and one REST request path. No public backend database implementation was inspected or assumed.

## Declared differences

| Tanatasa                                                                       | ShopAgent in this Spec                                           |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| Guest token returned by cart creation; optional account and bearer credentials | Existing operator-issued invitation in `SHOPAGENT_SESSION_TOKEN` |
| Generic manifest discovery and live `tools` command                            | Installed twelve-operation route index; no new endpoint          |
| `buy` / `start_checkout` and other account/after-sales commands                | Existing twelve operations only                                  |
| Numeric variant identifiers in its CLI examples                                | Existing string identifiers                                      |
| `buyer_confirmed` input for payment preparation                                | Existing independent browser review record                       |
| Public npm package                                                             | Locally packed, independently installable private package        |
| Real merchant transactions                                                     | Simulated offers and Stripe Sandbox                              |

Do not translate the token model, generate a confirmation, coerce variant strings to numbers, or add unsupported operations to make examples look identical.

## Local reuse points

- `src/catalog/rest.ts`, `src/cart/rest.ts`, and `src/payment/http.ts`: existing HTTP operations.
- `src/mcp/server.ts`: twelve operation names and current MCP contracts.
- `src/http/json-body.ts`: current 32 KiB server body limit.
- `scripts/opencode_client.py`: process-isolated Agent configuration and credential separation.
- `scripts/run-evals.py`, `scripts/run-lifecycle-evals.py`, and `scripts/run-goal-evals.py`: current fixture, transport recording, observation and execution helpers.
- `evals/scorer.py` and `evals/lifecycle_scorer.py`: existing outcome grading.
- `src/telemetry/trace.ts`: current trace representation and header parsing.

The current OpenCode adapter disables arbitrary built-in tools. A CLI evaluation therefore needs an explicit bounded execution path; changing a prompt alone cannot test the executable. The adapter must execute the real CLI and preserve stderr/exit status.

## Interpretation limits

These sources support the CLI transport design. They do not establish that a CLI improves shopping success or reduces cost. The paired tests in this Spec measure supported use on existing known tasks. They do not measure Tanatasa's production reliability or reproduce its private infrastructure.
