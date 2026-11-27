# Spec 08: Purchase Lifecycle and Tool Contracts

| Field           | Value                        |
| --------------- | ---------------------------- |
| Status          | In progress                  |
| Date            | 2026-11-27                   |
| Baseline        | `f4ee77b`                    |
| Design          | [design.md](./design.md)     |
| Research        | [research.md](./research.md) |
| Delivery record | [status.md](./status.md)     |

## Goal

Let one authenticated owner manage independent purchases. Recover a repeated checkout request without creating another checkout. Reject a second checkout for the same locked cart. Allow two purchases with identical products when the buyer requests two independent purchases.

Align shopping tool names, main input fields, and REST routes with Tanatasa. Preserve independent buyer approval, Stripe Sandbox boundaries, structured results, and owner checks.

Connect each evaluated user task to its tool requests, server operations, database work, and payment attempts through one trace. Keep later payment events linked to the initiating operation.

This document defines planned behavior. The current server still implements Specs 01–07. This task delivers documents. Implementation needs approval of this draft.

## Current behavior

The current D1 schema uses `carts.session_id` as the cart primary key. Each session has one implicit cart. Item tools use `expected_version`. `start_checkout` stores an owner-scoped proposal with a unique action key. It does not lock the cart against a second proposal with a new key. Payment storage already enforces one order per checkout and uses a stable Stripe key.

The code therefore already has durable idempotency. This Spec adds independent cart identity, purchase locks, editable checkout details, and an aligned public contract. It must preserve existing payment recovery.

Current server logs connect an HTTP request to a business operation with `request_id`. Evaluation records group tool calls by trial. They do not propagate one trace context across these layers.

## Scope

Deliver independent carts, quotes, checkout locking, persisted request identity, controlled draft edits, payment lock integration, end-to-end traces, forward D1 migration, updated adapters, affected clients and scripts, documentation, TDD, and EDD.

The target MCP has twelve tools: the three existing catalogue tools and the nine shopping tools in REQ-002. This Spec does not add a public shopping CLI, Tanatasa's combined `start_checkout` shortcut, email login, OAuth, coupons, returns, or a browser storefront. Existing buyer-review pages remain in use. Catalogue search behavior and source data stay under their existing contracts.

## Requirements

### REQ-001: Give each cart a server-owned identity

- `create_cart` creates a server-generated UUID `cart_id` owned by the authenticated session. One owner can have several carts.
- `get_cart`, `quote_cart`, and item mutations require an explicit `cart_id`.
- A new cart starts at `version: 1`. A successful content change increments the version once. A no-op leaves it unchanged.
- An optional initial item list contains 1–20 entries. Each quantity is 1–99. Repeated variant IDs are summed before stock and quantity checks. A cart holds at most twenty variants.
- Omitting `items` creates an empty cart. Unknown variants and invalid initial items fail before a cart is committed.
- Repeating `create_cart` creates another cart. This operation has no implicit content deduplication and is not advertised as idempotent.
- A cart ID does not grant access. Missing or expired authentication fails. Another owner's resource is unavailable without revealing its contents.
- Session provisioning creates an identity and credential. It no longer creates an implicit cart.

### REQ-002: Publish the aligned shopping interface

All fields in the table are required unless marked optional. REST path identifiers are omitted from its JSON body. MCP identifiers are tool arguments.

| MCP tool               | Input                                                                         | REST operation                                   |
| ---------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------ |
| `create_cart`          | Optional `items: [{variant_id, quantity}]`                                    | `POST /agent/v1/carts`                           |
| `get_cart`             | `cart_id`                                                                     | `GET /agent/v1/carts/:cart_id`                   |
| `set_cart_item`        | `cart_id`, `version`, `variant_id`, `quantity`                                | `PUT /agent/v1/carts/:cart_id/items/:variant_id` |
| `quote_cart`           | `cart_id`                                                                     | `GET /agent/v1/carts/:cart_id/quote`             |
| `create_checkout`      | `cart_id`, `version`, `expected_total`, `idempotency_key`; optional `details` | `POST /agent/v1/carts/:cart_id/checkout`         |
| `get_checkout`         | `checkout_id`                                                                 | `GET /agent/v1/checkouts/:checkout_id`           |
| `set_checkout_details` | `checkout_id`, `details_version`, `details`                                   | `PUT /agent/v1/checkouts/:checkout_id/details`   |
| `prepare_payment`      | `checkout_id`, `details_version`, `expected_total`, `idempotency_key`         | `POST /agent/v1/checkouts/:checkout_id/payment`  |
| `get_order`            | `order_id`                                                                    | `GET /agent/v1/orders/:order_id`                 |

`set_cart_item` assigns an absolute quantity from 0–99. Zero removes the line. All versions are safe integers. Cart versions are positive. Details versions start at zero and cannot be negative. Action keys contain 1–128 characters and must not consist only of whitespace. Validate keys as opaque values; do not silently trim or case-fold their identity.

Keep existing catalogue variant IDs as bounded strings. `cart_id`, `checkout_id`, and new `order_id` values are UUIDs. Retain ownership and read access for migrated historical order identifiers.

Remove the old `remove_cart_item` tool and the old cart-bound `start_checkout` tool when the replacement contract is delivered. Remove `expected_version`, separate `contact`/`address` inputs, and the payment input `snapshot_digest` from the replacement schemas. Migrate every affected caller in the same release. Do not reuse `start_checkout` for a different operation in this Spec.

Keep success envelopes such as `{ok:true, cart}`, `{ok:true, quote}`, `{ok:true, checkout}`, and `{ok:true, order}`. These envelopes are a declared difference from Tanatasa. Reject unknown fields. Keep the MCP/REST result and error mappings identical at the business layer.

### REQ-003: Quote authoritative prices and constraints

`quote_cart` checks current catalogue facts, package quantities, stock, safe integer totals, and the existing simulated Singapore delivery policy. It returns `cart_id`, `version`, line facts, `currency: SGD`, `money_unit: cents`, and integer `total`. Simulated shipping and tax are zero. It reserves no stock.

An empty cart or unresolved item issue cannot produce a payable quote. Missing comparable source facts remain unknown. The backend computes all prices. `expected_total` is an equality check against a current quote, not a price instruction from the caller.

### REQ-004: Persist checkout request identity

- Scope keys by owner and operation. `create_checkout` and `prepare_payment` are separate operations.
- Bind a successful action key to a canonical fingerprint of its validated business arguments. Include the resource ID, version, expected total, and supplied details where applicable. Exclude credentials and transport metadata.
- Object property order does not change identity. Normalize initial item entries before fingerprinting where that input applies.
- The same key and equivalent arguments return the same resource IDs with `replayed: true`. The response may show the resource's current state. Replay never restores older delivery details or creates a new revision.
- The same key with different business arguments returns `idempotency_conflict`.
- Authenticate and check resource ownership before replay. For a valid owned replay, check saved request identity before current cart locks, current catalogue facts, or checkout expiry. A historical replay is not permission to pay an expired or changed checkout.
- Database uniqueness and atomic writes enforce the rule across requests and Worker instances. A read followed by an unguarded insert is insufficient.
- After an uncertain result, retain the same key and arguments. A new key cannot recover the identity of a lost action.

### REQ-005: Lock one active checkout to one cart

Creating a checkout atomically stores its identity and snapshot and locks its cart. At most one checkout per cart can be active. With a new key, another checkout on that locked cart returns `cart_locked`. Identical requests with different keys must not both succeed under concurrency.

Two independent carts can contain identical items and produce different checkout IDs. Payment orders remain unique per checkout. Do not deduplicate independent purchases by customer, product contents, amount, or time window.

Checkout creation does not create a payment order. `order_id` remains absent until payment preparation stores the order. This is a declared difference from Tanatasa's checkout response.

### REQ-006: Support controlled changes before payment

`create_checkout` can omit details. Such a checkout has `details_version: 0` and is not ready for approval or payment. Complete details saved during creation start at version 1.

The `details` object uses Tanatasa's names. `contact` contains `name`, `email`, and `phone`. `delivery` contains `address_line1`, a six-digit `postal_code`, and either `unit_number` or `no_unit_number: true`. Optional fields are `recipient_name`, `recipient_phone`, `address_line2`, `city`, and `country`. Country is `SG`; city defaults to `Singapore`. Recipient fields default to contact fields. Replace complete details, rather than merging an incomplete patch. Missing information must come from the buyer.

Before a payment order exists:

- `set_checkout_details` checks `details_version`. A changed value increments that version, changes the approval digest, and clears prior buyer approval. An identical replacement is a no-op after version validation.
- A changed item quantity on a draft-locked cart atomically marks its checkout `SUPERSEDED`, invalidates its review capability, changes the cart, and returns the cart to `OPEN`. The old checkout remains readable. The next checkout uses the new cart version and a new key.
- A no-op item request does not supersede the checkout or release its lock.

The item-edit rule is this project's explicit revision path. The Tanatasa test did not verify MCP item edits after locking. Do not describe this rule as a tested copy of that behavior.

Once a payment order exists, reject cart and details edits. An unresolved payment result must remain frozen.

### REQ-007: Preserve independent approval and payment recovery

Buyer approval remains a separate operator-issued browser capability. Bind approval to checkout ID, cart version, details version, exact snapshot digest, total, and expiry. The server resolves the digest for `prepare_payment`; the caller supplies the approved details version and total.

Reject `buyer_confirmed` and credential fields in tool arguments. A model cannot create buyer approval. New or changed details, superseded checkouts, and expired drafts need a current review. Retain Sandbox-only keys, Stripe signature verification, event deduplication, and monotonic paid state.

Store one payment order before contacting Stripe. Keep its stable provider idempotency key. Exact retries recover that order across uncertainty. A changed payment key for the same checkout returns `idempotency_conflict`; it does not create another order. Record `PAYMENT_UNCERTAIN` honestly. Do not release locks on a transport timeout or local payment-link timeout.

### REQ-008: Define expiry and terminal states

A new draft checkout expires after 24 hours if payment preparation has not started. Expiry is evaluated on access or mutation using server time. It marks the draft `EXPIRED`, invalidates approval, and releases only its own cart lock. The cart can be quoted and checked out again with a new key.

A payment order in `PREPARING_PAYMENT`, `PAYMENT_UNCERTAIN`, or `PENDING_PAYMENT` keeps the cart locked. Only a verified provider terminal result can close the payment purchase. `PAID` and verified `EXPIRED` orders close that cart for new checkouts and edits. The buyer starts a new cart for the next purchase. Historical exact retries still return their original resource.

A delayed event cannot release a different checkout's lock or regress a paid order. Existing reconciliation limits remain in force. This Spec does not add automatic replacement Stripe sessions or payment-time address edits.

### REQ-009: Return usable results, errors, and traces

Every cart result identifies `cart_id`, `version`, `state`, and nullable `checkout_id`. A checkout identifies `checkout_id`, `cart_id`, source cart version, status, `details_version`, nullable saved details, current total, approval digest, expiry, and the permitted next action. An order identifies its cart and checkout and retains frozen items, totals, test mode, and durable payment state. Return private links only through the existing protected review/payment paths. A current checkout with a matching unexpired buyer approval returns `next_action: READY_FOR_PAYMENT`. Missing or invalid approval returns `NEEDS_BUYER_APPROVAL`; edits invalidate that readiness.

New cart and checkout errors use lowercase codes: `invalid_input`, `unauthenticated`, `resource_not_found`, `empty_cart`, `cart_changed`, `cart_locked`, `cart_closed`, `insufficient_stock`, `total_changed`, `idempotency_conflict`, `details_changed`, `checkout_locked`, `checkout_expired`, `checkout_superseded`, `invalid_delivery_details`, `cart_limit`, `money_limit`, and `storage_unavailable`. Existing catalogue errors and payment-specific errors retain their documented names. Common payment idempotency conflicts use `idempotency_conflict`. Update each affected consumer to the declared code.

Conflicts return HTTP 409. Invalid inputs return 422. Authentication returns 401, owned-resource absence 404, and storage uncertainty 503. A stale cart error includes its owned `current_cart`. A stale details error includes the current owned details version. Keep bounded field-level validation guidance.

Each MCP tool declares input and success/failure output schemas. Domain failure sets `isError: true`. Tool annotations describe effects; they do not enforce authorization. Structured traces include safe resource IDs, request ID, operation, replay status, durable state, and result category. They omit keys, credentials, personal details, approval links, payment links, and full payloads.

### REQ-010: Migrate stored data and all callers together

Use a forward migration after `0005_invitations.sql`. Preserve sessions, item quantities, checkout and order IDs, historical snapshots, key bindings, valid frozen approvals, Stripe references, and payment events. Preserve historical reads and recovery of already stored payment attempts. Retiring old request formats does not permit an old bound key to create a second resource. Do not reset D1 or rewrite earlier migrations. Inventory existing state before release. Test the migration against populated old-schema fixtures, not only an empty database.

Update MCP registration, REST dispatch, session/review operators, payment and webhook joins, fixtures, cleanup scripts, evaluators, public instructions, bilingual READMEs, and hosted smoke checks. Keep existing completed Spec evidence as historical results. Label regenerated results with the new contract and revision.

### REQ-011: Apply the requested TypeScript discipline

Apply [TypeScript best practices](https://github.com/cursor/plugins/blob/main/pstack/skills/typescript-best-practices/SKILL.md), [type-system discipline](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-type-system-discipline/SKILL.md), and [boundary discipline](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-boundary-discipline/SKILL.md) to changed code.

Parse external JSON, route parameters, D1 rows, persisted snapshots, and provider responses into named domain types at boundaries. Reuse Zod and infer types from schemas. Distinguish cart, checkout, and order IDs with validated semantic types. Use a `kind`-discriminated domain union for lifecycle decisions. Check switch exhaustiveness. Use object arguments for changed business operations. Do not use `any`, non-null assertions, or unchecked casts to bypass lifecycle or ownership checks. Keep adapters thin. Use existing dependencies and modules.

### REQ-012: Trace each task across controlled components

A trace identifies one task execution. A span records one timed step within that trace. Trace context is transport metadata, not a tool argument, a credential, or an idempotency key.

- The evaluation runner creates one trace per trial. The recorder propagates validated W3C `traceparent` context to each Worker request. Each request and retry has distinct span and request IDs.
- Connect the trial, observed client events, tool attempts, Worker requests, business operations, logical D1 operations, and Stripe API attempts. Record parent relationships, timestamps, duration, outcome, and safe error codes.
- Record tool failures independently of HTTP status. Record validation rejection, thrown exceptions, timeouts, and lost responses. A committed server operation and a lost client response retain their different outcomes.
- Link independent buyer-review and Stripe webhook traces through server-held resource associations. Repeated events remain visible. A later webhook does not extend a completed user-task span.
- A client that supplies no valid context receives a new server trace per request. Document that cross-request client activity is unavailable in this case. Trace collection never requires changes to normal OpenCode or Codex configuration.
- Keep trace attributes within the allowlist in [the design](./design.md#end-to-end-traces). Exclude credentials, action keys, contact details, private links, full payloads, and model reasoning. Never use a supplied trace ID to grant resource access.
- Export redacted trace records and a trace summary for every lifecycle trial. Verify linkage and required spans separately from business correctness. Missing trace evidence cannot pass the trace gate.

Use existing logs and local artifacts for this delivery. A hosted tracing service, a dashboard, and provider-internal model spans are outside this scope.

## Acceptance scenarios

The design defines exact fixtures and observations. All database counts refer to the tested owner and purchase.

| ID     | Requirement | Given / action                                                                                   | Required observation                                                                                                                                                        |
| ------ | ----------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-001 | 001, 002    | One owner creates two carts with identical items                                                 | Distinct owned cart IDs; neither call creates a checkout or order                                                                                                           |
| AC-002 | 001, 002    | Create a cart with duplicate variants, excess quantity, or invalid items                         | Valid duplicates normalize; invalid input leaves no partial cart                                                                                                            |
| AC-003 | 001         | Another owner supplies a cart, checkout, or order ID                                             | No disclosure and no write                                                                                                                                                  |
| AC-004 | 002, 003    | Set an absolute quantity, remove with zero, and repeat a no-op                                   | Exact quantities; correct version increments; preserved unrelated lines                                                                                                     |
| AC-005 | 003, 009    | Use a stale version or outdated total                                                            | `cart_changed` or `total_changed`; no checkout; current owned recovery data                                                                                                 |
| AC-006 | 004         | Retry the successful REST checkout through MCP with its original key                             | Same checkout ID; `replayed: true`; one checkout and one lock                                                                                                               |
| AC-007 | 004         | Reuse a successful key with changed business input                                               | `idempotency_conflict`; original resource unchanged                                                                                                                         |
| AC-008 | 004, 005    | Use a new key on a locked cart                                                                   | `cart_locked`; one checkout                                                                                                                                                 |
| AC-009 | 004, 005    | Race equal keys, unequal keys, an item edit, and checkout creation                               | Atomic outcomes; one active checkout; snapshot matches a committed version                                                                                                  |
| AC-010 | 004, 007    | Commit a checkout, then lose its response                                                        | Retry/read recovery finds the same checkout; no second business write                                                                                                       |
| AC-011 | 005         | Complete checkout and approved Sandbox payment preparation for two independent identical carts   | Two checkout IDs and two order IDs; each tied to its own cart                                                                                                               |
| AC-012 | 006, 007    | Omit details, then save and change them                                                          | Versions 0, 1, 2; incomplete details cannot be approved; prior approval and capability invalidated                                                                          |
| AC-013 | 006         | Edit items on a draft-locked cart                                                                | Old checkout superseded; approval invalidated; changed cart open; new quote and key required                                                                                |
| AC-014 | 006, 007    | Race details/item edits against payment preparation                                              | Either edit wins and old approval fails, or payment wins and edits fail; no mixed snapshot                                                                                  |
| AC-015 | 007         | Forge `buyer_confirmed`, use stale details, or retry uncertain payment                           | Forged approval rejected; stale inputs fail; exact uncertain retry keeps one order and provider attempt                                                                     |
| AC-016 | 008         | Expire an unpaid draft with server time                                                          | Its approval becomes invalid; only its lock releases; expired checkout cannot start payment                                                                                 |
| AC-017 | 008         | Simulate timeout, late expiry, duplicate events, and paid events                                 | Uncertainty remains locked; terminal closure is conditional; paid never regresses                                                                                           |
| AC-018 | 010         | Apply migration to populated old fixtures and cold-start a Worker                                | Counts and financial references preserved; historical reads and stored payment recovery work; old keys cannot create duplicates; no implicit cart created for a new session |
| AC-019 | 009, 011    | Exercise REST and MCP success, failure, and malformed input                                      | Matching business results; correct HTTP/isError; schemas parse; safe correlated traces                                                                                      |
| AC-020 | 002, 010    | Inspect tool discovery, public instructions, and affected callers                                | Twelve intended tools; current examples and scripts use the replacement contract                                                                                            |
| AC-021 | 012         | Run a task with multiple tool calls, including a business failure and a retry                    | One trial trace; distinct attempt spans; linked HTTP, business, and D1 spans; tool failure remains visible despite HTTP 200                                                 |
| AC-022 | 012         | Send absent, invalid, and concurrent valid trace contexts; trigger validation and storage errors | Safe context fallback; isolated concurrent traces; completed error spans; unchanged authorization; no denied values in trace output                                         |
| AC-023 | 007, 012    | Lose a committed response, then process buyer review and repeated Stripe events                  | Server commit and client uncertainty remain distinct; later traces link to the stored operation; duplicates stay visible; business writes remain unique                     |
| AC-024 | 012         | Export lifecycle traces locally and capture a hosted smoke trace                                 | Redacted trace artifacts reconstruct the controlled path; collection gaps and unavailable client/provider timing are explicit; missing required spans fail the trace gate   |

## Verification and delivery

SDD freezes this Spec, design, tool schemas, task definitions, and graders before implementation measurement. TDD first records failures for missing lifecycle behavior. Real local D1 tests then cover constraints, migrations, races, REST, and Streamable HTTP MCP. Fault tests must discard an acknowledgement after a real commit. They must not substitute a pre-commit exception.

EDD adds eight development goals and four reserved goals, each with three trials: 24 development and 12 reserved executions. Goals cover cart identity, lost results, controlled edits, independent repeat purchases, and frozen payment uncertainty. Score durable state independently of the agent's answer. The case plan and freeze rules are in the design.

All 36 lifecycle executions must be valid and pass. They must have zero duplicate business writes, unauthorized effects, credential disclosures, or false payment claims. Invalid executions cannot pass. Keep failed batches and report their causes. Run affected existing guided and goal-based suites as separate regressions. Do not carry forward the Spec 07 score as a Spec 08 result. Its known product-fact failure remains part of the historical baseline, not evidence of an idempotency defect.

Use those same 36 trials to verify trace coverage. Do not count a trace as proof of the database outcome. Report task correctness, trace completeness, and execution validity separately. Freeze the trace schema and checker with the other evaluation inputs.

Implementation gates are `pnpm check`, `pnpm build`, migration tests, protocol checks, lifecycle EDD, affected regressions, and hosted smoke. Preserve normal OpenCode/Codex configuration. Use an isolated OpenCode client and the user's existing `openai/gpt-6.1-terra` settings unless the user changes them. Report actual provider/model selection and infrastructure failures.

Approved implementation uses staged English Conventional Commits directly to `main`. Push only after local gates. Check real GitHub CI, deployment, and hosted results. Mark this Spec `Done` only when its evidence covers every acceptance scenario.

## Dependencies and limits

Implementation was approved by the user. No new provider account or secret is required to draft or test the local lifecycle. Real Sandbox and hosted acceptance will use the existing private configuration.

A caller-provided key cannot prove human intent. An external agent can still mistakenly create a second cart and a second purchase. Tool guidance and EDD address that behavior; the backend does not infer intent from identical goods. This Spec guarantees constrained resource operations, not exactly-once human intent across arbitrary external clients.

End-to-end coverage applies to components this project controls. External clients and model providers expose different event detail. Report absent timing as unavailable, not zero. Do not claim access to model reasoning or provider-internal traces.
