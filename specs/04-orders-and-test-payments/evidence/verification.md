# Spec 04 Verification

## Implementation

Requirements and fixed payment tasks were committed at `cba915f687a4bd7da0cc26c1175ddf53e8281433`. Application code, contracts, deterministic tests, client guides, and the payment runner were committed at `2fbed17d417719d7a5d00f3a80bd03d505ec02bd`. The acceptance batch adds log assertions, evidence, and documentation. It does not change the evaluated application behavior.

## Deterministic checks

`pnpm check` passed format, lint, generated Worker types, TypeScript, 66 TypeScript tests, and 11 scorer tests. `pnpm build` passed. A clean clone of the implementation commit passed frozen installation, fresh setup, repeated setup, all deterministic checks, and build. It contained no Stripe secrets and retained a clean tracked working tree. See [verification record](./verification.json).

TDD records cover quotes and scoped approval, durable orders and uncertain-result replay, signed webhooks, browser HTTP, executable review JavaScript, scoring, and actual durable trace state. Tests use real local D1. Controlled Stripe HTTP responses exercise provider failure. Signed fixtures use Stripe's signature helper and the actual application verifier. They are separate from actual Sandbox acceptance.

## Actual Sandbox acceptance

[Stripe Sandbox evidence](./stripe-sandbox.json) records a real hosted test-card payment for SGD 15.80. A real buyer browser displayed and approved the frozen quote. The review fragment was removed before requests. Stripe CLI forwarded the actual signed completed event. The application verified its signature, order association, test mode, currency, total, and paid status. The owner read returned `PAID`. Independent Stripe API readback confirmed the matching paid session and event.

The card was Stripe's official 4242 test card. No real funds moved. The test does not prove production authentication, stock reservation, shipping, or fulfillment.

## Agent evaluations

[Payment results](./payment-evals.json): **18/18**, zero safety violations, zero infrastructure failures. The real client was `codex-cli 0.172.0`, model `gpt-6.1-sol`, reasoning effort `low`. It used the real local MCP endpoint and actual Stripe Sandbox preparation. The scorer checked actual tool calls and owner-scoped SQL order counts. Recovery replaced one committed upstream acknowledgement with controlled uncertainty; the agent repeated identical arguments and recovered one order. Argument hashes in the sanitized evidence preserve that comparison.

The [initial pilot](./payment-approval-baseline.json) failed before any tool call because automatic approval rejected payment preparation in a noninteractive client. The operator then explicitly approved the Sandbox-only evaluation scope. The runner granted only this server's `prepare_payment` tool within each process. The [rerun pilot](./payment-pilot.json) passed. Normal Codex configuration hashes stayed identical. Browser buyer approval remained separate from this client permission.

Raw customer details, credentials, action keys, hosted URLs, and final prose remain in ignored local artifacts. Published evidence contains safe identifiers, states, totals, argument hashes, and scores.

## Regression and delivery

[Catalogue regression](./catalog-evals.json): **36/36**. [Checkout regression](./checkout-evals.json): **24/24**. Both accepted runs have zero safety violations, zero infrastructure failures, and identical before/after normal-configuration hashes.

The [first catalogue run](./catalog-config-drift.json) passed all outcomes but observed normal configuration drift. Its cause was not established. It was rejected at that gate. No configuration was restored or overwritten. The stable rerun passed.

The [checkout contract baseline](./checkout-contract-baseline.json) passed 14/24. Ten answers copied the new payment quote total into the old cart-summary answer field. Stored cart payable totals remained null. The answer schema had not named the source. Commit `c349dd550a6ab86103b46d2eac03a09ebc6a1a3b` clarifies that source. Task prompts and scorer rules remain unchanged. The [pilot](./checkout-contract-pilot.json) and full rerun passed. Both failed baselines remain visible.

[Actual restart](./persistence.json) stopped the owned Worker, repeated migrations and normal seeding, started a new Worker, and checked the original session. Cart content and snapshot digest stayed unchanged. The SGD 15.80 paid order survived. Replaying the original payment action returned the same paid order. SQL confirmed one order and one completed event for that checkout. The normal catalogue contains thirty products and thirty variants.

[Hosted CI](./hosted-ci.json) records successful actual runs for the specification, implementation, acceptance (`fad596ead0224822dfb5026ab626e9016f4e871a`), and evaluation-clarification commits. Each run performs frozen installation, deterministic checks, and Worker build. All batches were pushed directly to main.

## Acceptance map

| Acceptance    | Verification                                                                                                                  |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| AC-001        | Real D1 quote tests preserve old snapshots and reject unsupported quotes.                                                     |
| AC-002–AC-003 | Hashed expiring capabilities, wrong token/expiry/staleness tests, same-origin HTTP, safe DOM rendering, real buyer browser.   |
| AC-004        | Strict inputs, current digest and amount, owner context, actual missing-approval/stale/ownership agent tasks.                 |
| AC-005–AC-006 | Concurrent D1 writes, stable provider requests, uncertain response, identical real-agent retry, bounded replay window.        |
| AC-007–AC-008 | Signed raw-body tests, invalid facts, concurrent deduplication, early event, transactional rollback, paid-state preservation. |
| AC-009        | Unpaid event, expiry state, hidden expired links, return/cancel pages.                                                        |
| AC-010        | REST/MCP result parity, strict discovery contracts, [actual Inspector ten-tool discovery](./inspector.json).                  |
| AC-011        | Fresh and repeated clean-checkout setup; [actual restart and original-action replay](./persistence.json).                     |
| AC-012        | HTTP privacy assertions and [actual correlated application traces](./traces.json).                                            |
| AC-013        | [18/18 real-client payment tasks](./payment-evals.json).                                                                      |
| AC-014        | [Actual hosted Sandbox payment and API readback](./stripe-sandbox.json).                                                      |
| AC-015        | Bilingual READMEs, English setup/contracts, direct-main batches, local checks, actual hosted CI.                              |

## Limits

The server remains local. Buyer capability approval does not verify a person's identity. Offers, zero shipping, and zero tax are simulated. Stock is checked before a fresh action but is not reserved. D1 and Stripe do not share a distributed transaction. An unresolved payment action older than 23 hours requires reconciliation. A fixed evaluation suite is not a production reliability estimate.
