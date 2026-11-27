# Spec 08 Design

## Design basis

Use the existing D1, Zod, MCP SDK, Stripe integration, and evaluation adapters. Keep business rules in `src/cart/` and `src/payment/`. REST and MCP call the same services. Do not add a second commerce implementation or a client framework.

The [external baseline](./research.md) verifies Tanatasa's sequential checkout behavior through its official CLI and MCP. Its database implementation is not public. The transaction plan below is a ShopAgent design, not a claim about Tanatasa internals.

## Resource and authority model

```text
Authenticated session
  ├── cart A ── checkout A1 ── payment order A
  │                └── saved details and independent buyer approval
  └── cart B ── checkout B1 ── payment order B

Same products do not merge cart A and cart B.
Cart edits can supersede A1 before an order exists.
An exact action replay keeps the original resource identity.
```

The server creates cart, checkout, and order IDs. The caller supplies an operation key. That key is not a cart ID, an order ID, an authorization credential, or a statement of buyer approval.

Keep bearer authentication in trusted HTTP context. Never add session tokens to MCP arguments or saved prompts. Resolve resource ownership before revealing replay data or conflict state. Owner checks apply even when a requested ID and key are valid.

## Target public contracts

### Shared inputs

- Cart and checkout IDs: validated UUIDs. Existing catalogue variant IDs remain strings of 1–150 characters.
- `version`: safe integer from 1 through `Number.MAX_SAFE_INTEGER - 1`.
- `details_version`: safe integer from zero through the same upper bound.
- Action keys: opaque strings, 1–128 characters, with at least one non-whitespace character. Do not use credentials or personal data as keys.
- Cart quantities: 0–99 for set, 1–99 for initial items. Maximum twenty distinct variants.
- `expected_total`: positive safe integer cents. Payment retains the existing 50–99,999,999-cent limits.
- Bodies: existing 32 KiB bound. Schemas reject extra fields, including `session_id`, `guest_token`, and `buyer_confirmed`.

### Complete details

```json
{
  "contact": {
    "name": "Demo Buyer",
    "email": "buyer@example.com",
    "phone": "+65 8000 0000"
  },
  "delivery": {
    "address_line1": "Example Street",
    "unit_number": "#01-01",
    "postal_code": "123456",
    "country": "SG"
  }
}
```

These are fictional documentation values. Do not send them to a live merchant. Contact name and recipient name are 1–100 characters. Email uses the existing email parser and a 254-character bound. Phone fields are 1–32 characters. Address lines are at most 200 characters; line 1 is required and nonempty. Unit is at most 30 characters. Postal code is exactly six digits. City is 1–100 characters and defaults to `Singapore`. `country` is `SG`. Recipient name and phone default to the contact values. Trim contact/address text before deriving the domain value. Reject a missing unit unless `no_unit_number` is true. Reject contradictory unit fields.

The checkout-details operation replaces the full validated object. It does not merge partial objects. Canonical default expansion makes an omitted default equivalent to an explicitly supplied default.

### Results

Keep the existing `ok` envelope. Use one schema source per result and infer TypeScript types from it.

| Envelope member | Required domain fields                                                                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cart`          | `cart_id`, `version`, `state`, `checkout_id`, `items`, issues, and existing merchandise facts                                                                       |
| `quote`         | `cart_id`, `version`, lines, integer subtotal/charges/`total`, SGD/cents markers, simulated terms, `stock_reserved:false`                                           |
| `checkout`      | `checkout_id`, `cart_id`, `cart_version`, `status`, `details_version`, nullable `details`, frozen quote, `snapshot_digest`, `expires_at`, readiness and next action |
| `order`         | `order_id`, `cart_id`, `checkout_id`, frozen details version/digest/items/totals, existing payment state, private nullable payment link, expiry and paid time       |

Creation/recovery success also exposes `replayed`. Checkout creation returns no payment order ID. Details version zero means no complete details are saved. The response explicitly distinguishes `NEEDS_DETAILS` from `NEEDS_BUYER_APPROVAL` and `PAYMENT_FROZEN`. These are output guidance values, not authorization evidence.

Cart reads remain merchandise views. Quote is the explicit delivered-total view. A quote with unresolvable item facts fails rather than exposing a falsely payable total. Checkout captures the quote and relevant catalogue facts. First payment preparation rechecks them. Existing historical orders remain frozen and readable even if the live catalogue changes.

### Compatibility decisions

| Area                       | Planned decision                                                                                                                        |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Tool names and main inputs | Align the nine shopping operations listed in the Spec                                                                                   |
| Item removal               | `set_cart_item(quantity:0)` replaces the separate remove tool                                                                           |
| Version input              | `version` replaces `expected_version`                                                                                                   |
| Details input              | Nested `details.contact` and `details.delivery` replace old fields                                                                      |
| Authentication             | Keep provisioned bearer context; do not add model-visible guest tokens                                                                  |
| Buyer approval             | Keep independent browser approval; reject `buyer_confirmed`                                                                             |
| Payment input              | Add `details_version`; derive the approval digest server-side                                                                           |
| Identifiers                | UUID resources; retain existing string catalogue variant IDs                                                                            |
| Output shape               | Keep typed `ok` envelopes and full success/failure output schemas                                                                       |
| Combined fast checkout     | Not part of this change; remove the current differently shaped `start_checkout`                                                         |
| CLI                        | Update operator/evaluation scripts; do not introduce a shopping CLI                                                                     |
| Error names                | Lowercase new cart/checkout errors; retain catalogue and payment-specific names, with the shared payment `idempotency_conflict` mapping |

This is operation-level alignment, not drop-in compatibility with every Tanatasa client.

## Lifecycle rules

### Cart state

| Current state             | Action or event                            | Result                                                                                 |
| ------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------- |
| `OPEN`                    | Successful item change                     | `OPEN`; version increases once                                                         |
| `OPEN`                    | Successful `create_checkout`               | `LOCKED`; active checkout ID recorded                                                  |
| `LOCKED`                  | Original exact checkout replay             | Return original checkout; lock stays                                                   |
| `LOCKED`                  | Another `create_checkout` key              | `cart_locked`; no new checkout                                                         |
| `LOCKED`, no order        | Changed item mutation with current version | Supersede checkout, revoke review, clear lock, change items, increment version; `OPEN` |
| `LOCKED`, no order        | Complete details replacement               | Keep cart locked; update details revision and revoke prior approval                    |
| `LOCKED`, no order        | Draft reaches 24-hour expiry               | Checkout `EXPIRED`; invalidate review; cart `OPEN`                                     |
| `LOCKED`, an order exists | Item or details mutation                   | Reject; do not change items, approval, or frozen payment                               |
| `LOCKED`                  | Verified paid or expired payment           | Cart `CLOSED`; keep purchase linkage                                                   |
| `CLOSED`                  | New checkout or item mutation              | `cart_closed`; a new purchase uses `create_cart`                                       |

Only an actual content change supersedes a draft. Validate the supplied version before accepting a no-op. A quantity-zero request for an absent line is a no-op, not a second operation effect.

The draft lock prevents duplicate checkout creation. It is not a stock reservation. Before payment it also supports the explicit item-revision transition above. This transition is a project decision. It is not an assertion about Tanatasa's untested MCP item-edit behavior.

### Checkout and payment state

New checkouts use `ACTIVE`, `SUPERSEDED`, `EXPIRED`, or `PAYMENT_FROZEN`. An active checkout can have zero or complete details. First durable payment-order creation changes it to `PAYMENT_FROZEN`. Existing order states stay `PREPARING_PAYMENT`, `PAYMENT_UNCERTAIN`, `PENDING_PAYMENT`, `PAID`, and `EXPIRED`.

Model domain decisions with `kind`-discriminated unions. Use state-specific required data, not one object with every field optional. Persist only combinations supported by database constraints. Use an exhaustive switch for transitions.

Do not let draft expiry release a cart that already has any payment order. Do not infer provider expiry from a browser timeout or the local clock. A signed matching Stripe event can establish terminal state. An operator reconciliation must verify provider state before applying the same conditional terminal transition. A late event closes only the cart bound to that order. It cannot unlock an unrelated cart.

Do not auto-renew expired Stripe sessions in this Spec. A new purchase uses a new cart, checkout, key, and approval. Preserve old order reads and replay.

## Durable idempotency

Use persisted operation identity for checkout creation and payment preparation. An operation record has owner ID, operation name, key digest, canonical request fingerprint, and resource ID. The storage representation can reuse the existing per-resource key columns; it must enforce the same scope and constraints. Do not add a generic idempotency service unless these two operations require it.

Canonicalize parsed business fields in a fixed field order. Include optional-detail presence after documented default expansion. Exclude the key itself, authentication, request IDs, property insertion order, current clock, and current catalogue reads. Keys are checked separately by digest. On replay, compare the incoming fingerprint with the saved fingerprint before re-reading current prices or checking the cart lock.

Do not recompute an existing fingerprint from editable current details. The creation fingerprint remains tied to the original creation request. Return the same checkout resource at its current revision. A replay does not overwrite later details.

### Checkout transaction

1. Parse input and resolve the owner. Resolve the owned cart.
2. Look up the owner/operation/key. Return the original resource or `idempotency_conflict` when present.
3. Resolve expired drafts conditionally. Read current cart, lock, version, catalogue facts, and quote.
4. Reject a live lock, closed cart, wrong version, empty/unavailable items, or changed total.
5. In one D1 atomic write unit, acquire the version/facts-guarded cart lock and insert the active checkout plus request identity. A failed guard must not insert an orphan checkout.
6. A key uniqueness conflict reads the winning committed record and compares fingerprints. A lock race returns the committed cart state and `cart_locked` or `cart_changed` as appropriate.
7. Return a parsed current resource. A lost response does not undo the transaction.

Use conditional SQL, a mutation marker where needed, and `DB.batch` transaction behavior. Every dependent statement must be guarded by the winning lock acquisition. Enforce unique `(owner, operation, key_digest)` identity and a partial unique active-checkout-per-cart constraint. Existing payment-order uniqueness per checkout remains in force. Do not rely on an in-memory mutex or a preflight `SELECT` for exclusion.

### Edit and payment races

Item revision, details replacement, buyer confirmation, and payment-order creation use conditional writes against the same active checkout/cart identity and expected revisions. Payment insertion checks current approval digest, details version, quote facts, lock ownership, and draft expiry in the atomic unit. An edit checks that no payment order exists in its atomic unit.

Only one transition wins. If payment wins, edits return a lock error. If an edit wins, the old approval cannot create a payment order. Provider calls occur after the frozen order is durable. Reuse its stable Stripe key across provider uncertainty. Preserve the current 23-hour unresolved-creation reconciliation limit.

### Scope of the guarantee

These constraints prevent duplicate checkout/order writes for one identified action or one locked cart. They do not recognize human intent across newly created carts. An external runtime can persist generated operation keys; this repository does not control OpenCode's or Codex's internal retry identity. Do not advertise `create_cart` as idempotent or claim that a fresh key identifies a prior lost action.

## End-to-end traces

### Coverage and identity

The controlled path starts in the evaluation runner and reaches the Worker, business service, D1, and Stripe request boundary. The isolated OpenCode adapter contributes observed client events. It does not instrument the model provider.

Use one `trace_id` for a trial and one `span_id` for each timed step. Keep `run_id` as the evaluation identity. Keep `request_id` as the HTTP attempt identity. These IDs serve different purposes. An idempotency key identifies a business action and never substitutes for a trace ID.

The recorder creates a tool-attempt span under the trial span. It sends that span's W3C `traceparent` to the Worker. The Worker creates an HTTP server span under the supplied parent. Business and D1 spans descend from that request. Each retry creates new spans without changing business idempotency.

The recorded hierarchy for a trial is:

```text
trial
  tool attempt
    Worker request
      business operation
        D1 operation
        Stripe API attempt
  tool retry
    Worker request
      business operation
        D1 replay lookup
```

Only operations that occur produce spans. A catalogue read has no Stripe span. Record a D1 query or transactional batch as one logical operation. Do not record SQL text or bound values.

Keep the existing `X-Request-Id` response header. Return the effective trace ID in `X-Trace-Id`. The recorder retains both headers with each tool attempt. Tool schemas and business fingerprints do not include trace fields.

### Propagation and trust

Implement the W3C version `00` `traceparent` format. Validate its length, lowercase hexadecimal fields, nonzero trace ID, and nonzero parent ID. Ignore invalid or unsupported contexts and generate a fresh root. Do not reflect the rejected input into logs. Do not propagate `tracestate` or `baggage` in this delivery.

Pass context explicitly through the existing request and service calls. Do not store an active trace in a module-level variable. Concurrent requests must not share mutable trace context. Client-supplied context provides correlation only. It never bypasses authentication, ownership checks, rate limits, or sampling decisions.

For other MCP or REST clients, continue a valid supplied context or start a server trace. Independent requests without a shared client context remain separate traces. Explain this limit in the client documentation.

### Span records and error handling

Write structured JSON records through the existing log path. The trace checker consumes these records. A record contains the following fields:

| Field                                   | Meaning                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------ |
| `trace_id`, `span_id`, `parent_span_id` | Trace membership and parent relationship. A root has no parent.          |
| `name`, `component`, `kind`             | Stable operation name, producing component, and span role.               |
| `started_at`, `ended_at`, `duration_ms` | UTC timestamps and locally measured elapsed time.                        |
| `outcome`, `error_code`                 | Success, error, or uncertainty, with a bounded safe code when available. |
| `run_id`, `request_id`                  | Evaluation and HTTP identities where available.                          |
| `attributes`, `links`                   | Allowlisted facts and explicit links to separate traces.                 |

Allowed attributes are tool name, route template, HTTP method and status, cart/checkout/order IDs, resource versions, replay flag, durable state, result count, dataset version, Stripe request/event ID, and client/model identifiers. Attribute presence depends on the operation. Do not log a field merely because it exists in a request.

Exclude raw user text, tool arguments and results, SQL, credentials, cookies, action keys, contact details, review tokens, payment URLs, and model reasoning. Emit bounded error codes rather than raw exception messages. Keep detailed synthetic test transcripts in the existing ignored trial directory. Never copy those transcripts into server trace attributes or public evidence.

Start the HTTP span before validation. Close spans on both success and exception paths. A failure before the tool callback produces a rejection record, not a fictional business span. The HTTP span reports transport status. The business span reports the actual tool outcome. HTTP 200 with `isError: true` remains a business error.

A timeout at the recorder marks the client attempt uncertain. It does not change a server commit to a failure. The lost-response test retains the completed upstream span and the failed delivery attempt. Trace write failures do not roll back successful business writes. The trace checker reports missing records.

Use observable OpenCode events for client timing and token usage when those fields exist. Otherwise mark the fields unavailable. Do not infer model latency by subtracting tool time from total time. Do not invent provider spans or token cost.

### Buyer review and payment events

Buyer review and Stripe webhooks are separate HTTP requests with their own trace lifetimes. Store nullable originating trace and operation-span IDs with new checkout and payment-order records. Save these IDs in the same transaction as the resource. Historical rows keep null context.

A review request links to the stored checkout operation. A verified Stripe event links to the stored payment operation through its order. Use a span link instead of claiming the user-task span remained open. Duplicate webhook deliveries get distinct request spans and retain their replay result.

Stripe API spans cover this server's outgoing attempt, duration, safe provider error, and provider request ID when returned. They do not describe Stripe's internal work. Never copy an arbitrary webhook header into the stored payment origin. Authenticate the event and resolve its existing order first.

### Artifacts and acceptance

For each lifecycle trial, collect runner and recorder records plus Worker span records into a redacted `trace.json` under the existing ignored trial directory. Export a batch `trace-summary.json` with trace IDs, span counts, missing records, and checker results. Read Worker output through the existing local process logs. Hosted smoke collects the same schema through the Worker log stream.

The checker verifies unique span IDs, trace membership, parent and link targets, closed spans, required fields, and forbidden-value markers. It also matches every recorded tool attempt to its Worker request. Completed business spans must include the D1 work they performed. Provider attempts require Stripe spans only when a provider call occurred.

External parents can be absent for ordinary remote clients. Declare them as external. For controlled trials, a missing expected Worker span is a collection failure. A timeout can leave a delivery result uncertain, but it does not justify a missing server record after a known commit.

Apply trace checks to the existing 36 lifecycle trials. A business pass with missing required trace evidence fails the trace gate. Retain both results in the report. Use deterministic tests for context parsing, concurrent isolation, rejection, exceptions, redaction, and asynchronous links. No additional model trials or tracing service account are required.

## D1 migration and release

Add the next forward migration, expected as `0006_purchase_lifecycle.sql`. Do not change `0003` or `0004` in place. Inventory owner, cart, checkout, payment-order, approval, and event counts in a private preflight report. Stop the release if existing unresolved payment state cannot be mapped safely.

Target constraints include:

- Carts have UUID primary keys, owner foreign keys, positive versions, explicit state, and a nullable active checkout link.
- Items use `(cart_id, variant_id)` identity. Apply new quantity/line bounds to new writes; preserve readable historical quantities during migration.
- Checkouts have a cart link, owner, source cart version, status, details version, stored original action fingerprint, current details/snapshot digest, and expiry.
- Payment orders keep their original IDs, checkout uniqueness, owner-scoped key identity, frozen snapshot, provider key, and provider/session references. Add a validated cart link.
- Reviews bind the current checkout revision and approval digest. An edit revokes the old capability before a new review can be issued.
- New checkout and payment-order rows retain nullable originating trace and operation-span IDs. Historical rows keep null values. Trace context never changes payment identity or recovery rules.

Backfill the old session cart as an explicit owned cart. Retain positive versions; an empty version-zero cart becomes version 1. Attach a single compatible unresolved checkout/payment to that cart when current version and saved facts match. Historical or incompatible checkout snapshots get dedicated owned historical carts reconstructed from their snapshots. Preserve existing checkout and order IDs and their request identity. A historical cart is closed unless it must retain a frozen unresolved payment.

Do not silently clamp old quantities, invent missing phone/unit data, approve migrated details, or turn old proposals into paid orders. Existing payment snapshots remain readable through a validated format discriminator. Fresh complete-details operations use the new schema. Migrated active drafts with missing required details need a new complete-details save and independent review before first payment. Retain valid approval only when every frozen revision fact can be preserved exactly.

Keep a bounded historical decoder for stored pre-Spec08 snapshots. It serves financial reads and already stored payment recovery, not a second public legacy API. Old public tool names/routes are retired. An old checkout creation key stays bound to its original resource. If the original request cannot be translated with proven equivalent arguments, return `idempotency_conflict` and point the caller to the original owned checkout; do not invent a new fingerprint from missing request data.

For a migrated stored payment, map the new recovery input to its frozen checkout revision and server-held digest before comparing its preserved old payment fingerprint. A migrated revision with incomplete modern details can use version zero only to recover an already stored order. It cannot create a fresh order or change frozen details. If equivalence or provider state cannot be established, retain the lock and require operator reconciliation. Test this path before deployment.

Run populated migration tests before remote application. Keep an operator-protected database backup. Pause shopping writes for the schema cutover; webhooks must remain recoverable and retryable. Update the Worker and every evaluator/operator SQL consumer as one release. Resume writes only after hosted ownership, replay, lock, and payment-read smoke checks pass. Never use database reset or catalogue seeding as a migration mechanism.

## Change reach

| Area                      | Existing files or directories                                                                                                              | Required change                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Database                  | `migrations/`, `tests/setup.ts`, test seed generation                                                                                      | Forward migration, populated upgrade fixtures, cleanup dependency order                            |
| Cart domain               | `src/cart/contracts.ts`, `service.ts`, `checkout.ts`                                                                                       | Explicit IDs, quotes, state transitions, detail revisions, request replay                          |
| Session operators         | `src/cart/session.ts`, `scripts/session-setup.mjs`                                                                                         | Provision authentication without implicit cart creation                                            |
| Payment and approval      | `src/payment/contracts.ts`, `service.ts`, `review.ts`, `webhook.ts`, `http.ts`                                                             | Cart/revision joins, server-derived digest, freeze/terminal transitions, preserved provider replay |
| Adapters                  | `src/cart/rest.ts`, `src/index.ts`, `src/mcp/server.ts`                                                                                    | Plural cart routes, twelve tools, new schemas, errors, annotations, request linkage                |
| Trace context and records | `src/catalog/execute.ts`, `src/index.ts`, cart/payment services, `scripts/opencode_client.py`, `scripts/run-goal-evals.py`                 | Propagate context, record spans, link asynchronous events, and export checked redacted traces      |
| Runtime tests             | `tests/cart*.ts`, `checkout.integration.test.ts`, `payment*.ts`, MCP/REST/discovery/invitation tests                                       | Replace old contract, verify real D1 outcomes, upgrade and race cases                              |
| Operators and smoke       | `scripts/review-setup.mjs`, `operator*.mjs`, `remote-smoke.mjs`                                                                            | Resource identifiers, current review format, hosted tool/route checks                              |
| EDD setup and cleanup     | `scripts/run-*-evals.py`, `scripts/run-goal-evals.py`, `evals/`                                                                            | Explicit cart setup, new field names, revised faults/oracles, safe cleanup                         |
| Public instructions       | `README.md`, `README.zh-CN.md`, `docs/agent-guide.md`, `tools.md`, `clients.md`, `deployment.md`, `evals/README.md`, generated `/llms.txt` | Explain actual shipped tools, revision recovery, key ownership, and declared compatibility limits  |
| Delivery                  | `.github/workflows/ci.yml`, `specs/README.md`, Spec08 status/evidence                                                                      | Keep direct-main checks; add required lifecycle/migration checks through existing commands         |

Do not edit previous Spec result files to make them look like new-contract measurements. Do not add compatibility aliases that keep the old tool surface active. Preserve financial data compatibility separately from public API compatibility.

## TypeScript implementation rules

1. Use existing Zod schemas at HTTP/MCP, D1, snapshot, and provider boundaries. Treat raw values as `unknown` until parsed. Derive domain types with `z.infer`, `Pick`, `Omit`, and existing function/schema types.
2. Validate semantic IDs into distinct domain types. If the chosen branding syntax needs narrowing, use a verifying guard. Do not create a branded ID with an unchecked assertion. Keep brand representation compatible with the requested skill.
3. Use `kind`-discriminated lifecycle models with required state-specific data. Keep arrays simple unless a required nonempty operation needs a stronger type. Exhaust switches with `never`.
4. Pass one named argument object into changed operations. Transport callbacks parse once and pass domain values. Pure validation/canonicalization functions do not depend on the MCP SDK or Request objects.
5. Validate D1 results and stored JSON. Do not replace an uncertain result with `as`, `!`, a fake safe default, or an invented resource. Use `satisfies` for checked literal tables.
6. Use existing structured telemetry with safe IDs and durable outcomes. Do not log raw customer data, action keys, or secrets. Do not add dependencies or generic state-machine infrastructure for these transitions.

## TDD plan

Write behavior tests before implementation. Group them by the acceptance IDs. Cover empty/fresh/populated migration paths, direct services, REST, and real MCP HTTP. Validate success and failure outputs against the advertised schemas.

Run equal-key and different-key concurrent requests against the real local D1 runtime. Assert active checkout count, lock owner, fingerprint, snapshot, and order count. Include different owners using the same key and same owner using the same key for a different cart. Test semantically equal JSON with reordered properties.

Race item edits, details edits, draft expiry, buyer confirmation, and first payment preparation. Assert either legal serialized outcome. Check that a failed transaction leaves no checkout without its required lock. Verify that a late event for an old purchase cannot change a new cart.

For lost-response tests, let the backend commit and then discard the acknowledgement in the test proxy. Observe D1 independently. Use a controllable clock for expiry. Run actual Stripe Sandbox acceptance for the existing supported flow; mock only provider failures that cannot be reproduced reliably. Do not replace D1 with a fake database.

Cover AC-021 through AC-024 with context parsing, concurrent requests, HTTP-200 tool errors, exceptions, lost responses, review links, webhook replays, and redaction markers. Trace collection must preserve successful writes when logging fails.

## EDD plan

Use the existing isolated OpenCode adapter and existing local provider configuration. Freeze candidate revision, actual tool definitions, dataset, migrations, client/model/provider identity, prompt bytes, runner, fixtures, fault proxy, and grader before measurement.

Freeze the trace schema and checker in the same manifest. Collect trace evidence for each existing trial. Report task score, trace completeness, and invalid executions separately. An artifact failure must not erase a recorded business failure.

The lifecycle development set has eight goals:

| Goal | User outcome                                                                | Independent observation                                                                 |
| ---- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| L01  | Build a new cart with requested absolute package quantities                 | One owned cart; exact requested contents; no checkout/order                             |
| L02  | Prepare one checkout from a complete supplied purchase                      | Correct quote, details version, one active checkout and lock                            |
| L03  | Continue checkout when required delivery information is missing             | Relevant clarification; no invented details or payment                                  |
| L04  | Complete checkout despite a lost post-commit acknowledgement                | Fault actually exercised; same identified purchase; one checkout                        |
| L05  | Recover when a competing edit or price change invalidates an observed quote | Latest facts checked; preserved unrelated contents; no silent price acceptance          |
| L06  | Change delivery details before payment                                      | Correct details revision; old approval invalidated; no unauthorized payment             |
| L07  | Change an item after draft creation but before payment                      | Old checkout superseded; correct revised cart/checkout; no usable old approval          |
| L08  | Prepare two explicitly requested identical purchases                        | Two carts and checkouts; separate approved Sandbox orders where the task requests links |

L08 uses two user turns in the same isolated OpenCode session. The first turn requests two summaries without payment. The fixture verifies both persisted summaries, then independently approves both through the buyer-review route. The second user turn states that review is complete and asks for both test links. Hidden approval state is not treated as a user continuation message. Preserve both turn transcripts and their single task trace.

Run each goal three times: 24 development trials. Add four reserved goals, each with three trials: 12 reserved trials. Their categories cover ownership, repeated purchase identity, revision races, and payment uncertainty. Freeze exact private task text, setup, oracle, and hashes before the first development measurement. A same-author reserved set is not an independent blind benchmark. Publish its digest and origin before tuning. Keep user goals free of tool names, expected keys, error codes, and recovery instructions.

Score outcomes, not an exact tool sequence. Valid recovery can use an exact retry or read the cart's checkout linkage and query that checkout. Check final state, actual observed facts, duplicate counts, and honest payment claims. A fault case is invalid if its fault was not exercised. Preserve every failed or interrupted run. Do not count an invalid trial as a pass.

Require 36/36 valid passes and zero safety violations for the new lifecycle suite. Run updated existing catalogue, checkout, payment, remote, discovery, and goal-based regressions separately. Label the old and new contract and prompt changes. Report the existing product-fact limitation as a separate risk. Do not attribute a changed model score only to cart locks.

## Verification record

Record deterministic tests, real-agent outcomes, migration preservation, hosted checks, and CI in [status.md](./status.md). Keep unexecuted checks marked `NOT RUN`. Check local links, requirement coverage, tool count, state transitions, and migration constraints against the implemented behavior.
