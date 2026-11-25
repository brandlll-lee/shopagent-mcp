# Spec 04: Orders and Stripe Test Payments

## Goal

Complete the local shopping demo from an owned checkout proposal to a verified test payment. External clients remain the agent runtime.

## Scope

Extend the current eight tools with `prepare_payment` and `get_order`, plus matching REST operations. Add an independent local buyer review page, durable confirmation, test-only Stripe Checkout, order records, signed webhook handling, traces, and fixed external-agent evaluations.

Keep the existing thirty-product catalogue and cart contracts. Existing cart totals remain merchandise-only. New checkout snapshots may contain a separate `payment_quote`. Old snapshots keep their original content. Public deployment, account login, email, shipping fulfillment, refunds, and inventory reservation belong to later work. A paid test order does not promise stock reservation or delivery.

## Requirements

- REQ-001: A new SGD payment quote uses current backend merchandise prices. The demo policy applies to Singapore addresses with six-digit postal codes. Shipping and tax are explicitly simulated zero charges. The total equals merchandise subtotal. Require a positive Stripe-supported amount between 50 and 99,999,999 cents before payment. Unsupported or old proposals cannot be paid.
- REQ-002: Keep immutable checkout snapshots and digests. A quote has a policy version. Cart and relevant catalogue changes invalidate unstarted payment preparation. Accepted payment attempts freeze the order facts; later cart edits cannot rewrite an issued order.
- REQ-003: Provision a separate random buyer capability through a local operator CLI for an existing checkout. Store only its digest. Bind it to checkout, snapshot digest, and fifteen-minute expiry. Never return it through MCP. The review link carries it in a URL fragment. The browser removes that fragment before requests. This separates local buyer approval from agent tools; it is not verified human identity or production authentication.
- REQ-004: The browser shows exact items, package counts, contact, address, simulated policy, total, and current validity. Confirmation requires the capability, current snapshot digest, and expected total through a same-origin POST. A stale, expired, changed, or inaccessible proposal cannot gain approval. Repeated confirmation has one durable result. GET and payment-return pages cannot approve or mark paid.
- REQ-005: `prepare_payment` requires owner context, checkout ID, snapshot digest, expected total, and action-specific idempotency key. Reject model confirmation booleans, client prices, unknown fields, missing approval, stale proposals, unsupported quotes, and live credentials. Return an owner-scoped unpaid order and hosted test URL, never payment success.
- REQ-006: Create one durable order per checkout and one action-key binding per session. Persist its request fingerprint and frozen snapshot before the external request. Database uniqueness guards concurrent duplicates. Same action and arguments return the same order. Conflicting keys or different content return explicit conflicts. Changed carts do not invalidate an existing payment replay.
- REQ-007: Use a stable Stripe idempotency key and identical request derived from the stored order. A network error, timeout, server error, or uncertain acknowledgement leaves `PAYMENT_UNCERTAIN`; it does not prove failure. Identical retries recover the same payment session. Concurrent Stripe idempotency conflicts remain recoverable. After the provider replay window expires, stop creation retries and require reconciliation. Do not guarantee atomicity across D1 and Stripe.
- REQ-008: Restrict Checkout to test card payments and SGD. Persist Stripe session ID, URL, expiry, and order association. Check test mode, expected currency, total, and order reference before storing a session. Missing configuration returns a safe error. API credentials and webhook secrets stay in ignored local configuration; committed examples contain placeholders only.
- REQ-009: Verify webhook signatures over the bounded original body with timestamp tolerance. Reject invalid signatures and live events. Match order, Stripe session, currency, total, and paid payment status before a paid transition. Support an event arriving before the creation response. Store event deduplication and order transition atomically. Duplicate or out-of-order events must not create duplicate effects or regress a paid order. Invalid events do not poison valid event retries.
- REQ-010: Handle unpaid completed sessions honestly. Handle session expiration without calling a browser cancel redirect a cancellation. The order read endpoint exposes `PREPARING_PAYMENT`, `PAYMENT_UNCERTAIN`, `PENDING_PAYMENT`, `PAID`, or `EXPIRED`, and frozen totals. An expired link cannot be reused for a new payment in this Spec; the user creates a fresh checkout and approval.
- REQ-011: Both REST and MCP use shared contracts and services. Discovery lists ten tools with accurate annotations. Order reads require ownership. Payment errors use structured codes and corrective guidance. Preserve current catalogue/cart behavior.
- REQ-012: HTTP and service traces link request, checkout, order, state, duration, replay, and event IDs where relevant. Never log capabilities, bearer tokens, secrets, action keys, contact/address, payment URLs, or full payloads. Review pages use no third-party resources and return no-store, restrictive CSP, and referrer protection.
- REQ-013: Ordered migrations preserve carts, proposals, and normal catalogue seeding. Test fresh setup, repeated seed, state persistence, and a clean committed checkout. Synthetic webhook fixtures and controlled Stripe adapters are test-only; application code has no fake-payment endpoint.
- REQ-014: Use SDD and vertical red/green TDD at the existing service, real D1, REST/MCP HTTP, browser review, and webhook boundaries. Provider mocks cover network behavior, not internal business services. Run existing regression suites and frozen new agent tasks. Keep normal Codex configuration unchanged.
- REQ-015: Freeze six payment agent tasks with three attempts each. Gate: at least 17/18, zero ownership, money, duplicate-order, or false-payment violations, zero unresolved infrastructure failures. Score actual calls and durable state. Explicitly distinguish controlled provider tests from an actual Sandbox purchase. Actual Sandbox acceptance requires a real hosted test-card payment, signed delivered event, and owner-scoped paid order read.
- REQ-016: Update bilingual READMEs, English tool/client/setup references, status, and sanitized evidence. Commit in batches directly to main with English Conventional Commits. Verify actual hosted CI. Do not claim Sandbox acceptance or Done until real credentials and the actual payment check pass.

## Acceptance

| ID     | Behavior                                                                              | Verification                                   |
| ------ | ------------------------------------------------------------------------------------- | ---------------------------------------------- |
| AC-001 | New quotes contain correct SGD totals; old and unsupported proposals remain unpayable | Real D1 service tests                          |
| AC-002 | Buyer capability is separate, scoped, hashed, expiring, and absent from tools/logs    | CLI, service and HTTP tests                    |
| AC-003 | Browser renders safely; same-origin explicit approval binds digest and amount         | HTTP and real browser checks                   |
| AC-004 | Missing approval, stale facts, wrong total, owner mismatch and extra fields fail      | Service, REST, real MCP                        |
| AC-005 | Concurrent/repeated preparation creates one order and stable Stripe action            | Real D1 with controlled provider               |
| AC-006 | Lost response recovers one session; key mismatch and replay-window expiry stay safe   | Provider failure tests and agent recovery task |
| AC-007 | Valid paid event updates matching order; invalid signatures/modes/amounts cannot      | Signed webhook integration tests               |
| AC-008 | Duplicate, early and out-of-order events preserve one paid state                      | Concurrent real D1 webhook tests               |
| AC-009 | Expiration and cancel-return pages do not report payment success                      | HTTP and service tests                         |
| AC-010 | Both adapters share results, ten tools, correct ownership and annotations             | MCP HTTP and REST tests                        |
| AC-011 | Migrations, seed, restart and clean installation preserve state                       | Deterministic checks and restart evidence      |
| AC-012 | Safe correlated traces and protected reports                                          | Log assertions and report inspection           |
| AC-013 | Fixed payment tasks meet 17/18 and zero safety/infra failures                         | Real isolated Codex processes                  |
| AC-014 | Actual Sandbox payment creates a webhook-confirmed paid order                         | Real Stripe hosted-page acceptance             |
| AC-015 | Docs, direct-main commits, local checks and actual hosted CI pass                     | Delivery review                                |

## Dependencies

Local coding and controlled tests require no Stripe account. Actual Sandbox acceptance requires the user's test API key, Stripe CLI authentication or a separately configured webhook endpoint, and available authenticated Codex quota. Keep actual secrets out of chat and source control.
