# Spec 04 Status

| Field                        | Value                                      |
| ---------------------------- | ------------------------------------------ |
| Status                       | Done                                       |
| Updated                      | 2026-11-26                                 |
| Implementation revision      | `2fbed17d417719d7a5d00f3a80bd03d505ec02bd` |
| Acceptance revision          | `fad596ead0224822dfb5026ab626e9016f4e871a` |
| Evaluation contract revision | `c349dd550a6ab86103b46d2eac03a09ebc6a1a3b` |
| Blockers                     | None                                       |

## Tasks

- [x] Define scope, contracts, test seams, acceptance and fixed evaluation cases.
- [x] Add payment quotes and independent buyer review using red/green tests.
- [x] Add durable owner-scoped orders and Stripe idempotent recovery using red/green tests.
- [x] Add signed webhook processing with atomic deduplication and payment-state checks.
- [x] Add two tools, matching REST, browser review and safe traces.
- [x] Run migrations, regression tests, real browser, Inspector and restart checks.
- [x] Run fixed external-agent suites and actual Stripe Sandbox acceptance.
- [x] Update bilingual guides, publish sanitized evidence, push batches and verify hosted CI.

## Verification

| Check                                     | Result                                                                                        |
| ----------------------------------------- | --------------------------------------------------------------------------------------------- |
| Format, lint, Worker types and TypeScript | Passed                                                                                        |
| TypeScript tests                          | 66 passed                                                                                     |
| Deterministic scorer tests                | 11 passed                                                                                     |
| Worker dry-run build                      | Passed                                                                                        |
| Clean committed checkout                  | Frozen install, fresh and repeated setup, checks, build, clean tracked state                  |
| Actual MCP Inspector                      | Ten tools discovered                                                                          |
| Buyer browser and Stripe hosted payment   | SGD 15.80 Sandbox payment, signed event, matching API readback and owned PAID read            |
| Final catalogue EDD                       | 36/36; zero safety/infra failures                                                             |
| Final checkout EDD                        | 24/24; zero safety/infra failures                                                             |
| Final payment EDD                         | 18/18; zero safety/infra failures                                                             |
| Model and client                          | gpt-6.1-sol, low effort, codex-cli 0.172.0                                                    |
| Normal client configuration               | Each accepted run has identical before/after hashes; isolated per-process MCP settings        |
| Actual restart                            | Cart, digest, paid state and original payment replay preserved                                |
| Normal development catalogue              | Restored to thirty products and thirty variants                                               |
| Actual GitHub Actions                     | Specification, implementation, acceptance and evaluation-clarification batches passed on main |

See the [acceptance map and evidence](./evidence/verification.md). Initial client approval rejection, catalogue configuration drift, and the ambiguous checkout-answer baseline remain recorded. The operator authorized Sandbox-only preparation. The clarified answer contract preserves original tasks and scorer rules.

## Scope limits

This is a local Sandbox demo. Buyer capabilities do not verify identity. Prices, inventory, zero shipping and zero tax are simulated. Stock is not reserved. Public deployment, email login and fulfillment are outside this Spec. D1 and Stripe do not share a distributed transaction. Unresolved payment creation older than 23 hours requires reconciliation.
