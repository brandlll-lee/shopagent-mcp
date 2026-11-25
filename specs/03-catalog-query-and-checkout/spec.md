# Spec 03: Catalogue Query Optimization and Cart Checkout

## 1. Goal

Let an external agent find products without loading every matching row into the Worker. Then let it build an isolated cart and prepare an accurate checkout summary for user review.

Deliver two parts in order. Part A improves the existing catalogue query path. Part B adds cart writes and checkout preparation. Both parts belong to this Spec. Each has separate commits and acceptance evidence.

Spec 02 remains the delivered correctness baseline for the thirty-record catalogue. Its tests and agent scores do not establish performance at a larger scale. This Spec extends its search implementation requirements. It preserves its public catalogue contracts and exact unit-price ordering. It also extends Spec 01's application state and Spec 02's three-tool discovery list with the cart tools below. Existing transport and log protection requirements remain active.

## 2. Scope

| Part   | Deliverables                                                                                                                                                                                    |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A      | SQL filtering, ordering, bounded page retrieval, compact projections, query-plan evidence, and repeatable larger-catalogue checks                                                               |
| B      | Session-owned carts, absolute quantities, server-calculated merchandise totals, contact and address validation, version checks, idempotent checkout preparation, and durable checkout summaries |
| Shared | MCP and REST adapters over the same services, strict contracts, correlated traces, real D1 tests, external-agent evaluations, documentation, and main-branch CI                                 |

Use the current Workers, D1, TypeScript, Zod, MCP SDK, and test stack. Keep the thirty-record Open Beauty Facts catalogue as the default dataset. Larger datasets are explicitly synthetic verification fixtures.

The checkout output is a purchase proposal. It is not an order, payment session, stock reservation, or proof of user approval. Stripe, payment webhooks, email login, public deployment, and a trusted user-confirmation channel belong to later Specs. Do not add a model-supplied confirmation boolean.

## 3. Requirements

### REQ-001: Database ordering and bounded retrieval

Apply all search filters, sorting, and page selection in D1 before returning rows to the Worker. Retrieve at most `limit + 1` result rows for each search candidate query. Use the extra row to determine `next_page`. Do not load and sort the full matching set in JavaScript.

Preserve `page`, `limit`, `next_page`, all existing sort names, hard filters, literal FTS matching, aliases, all-term matching, and the reported any-term fallback. Run fallback only when the all-term candidate set is empty. An empty later page must not trigger fallback. Batch search must use this same query path.

Pagination is stable for an unchanged dataset. This Spec keeps offset pagination. It does not promise snapshot pagination across concurrent catalogue updates.

### REQ-002: Exact and stable ranking

Keep the current FTS relevance weights. Use variant ID as the final tie-breaker for every sort. Preserve exact price-to-quantity ordering for supported normalized quantities. Rounded display unit prices must not determine order. Exclude unknown or incompatible quantities as before.

Verify the SQL ordering against an independent exact-arithmetic test oracle. Cover equal ratios, close ratios with the same rounded display price, zero prices, decimal quantities, and supported numeric limits. Do not accept a floating-point approximation as proof of equivalence.

### REQ-003: Query payload and plan evidence

Select only the fields needed for search summaries and ranking. Keep full descriptions and ingredient text in detail reads. Ingredient filters may still inspect ingredient text in SQL.

Check `EXPLAIN QUERY PLAN` for relevance, price, unit price, and representative hard filters. Add indexes or persisted sort fields only where the query design requires them. Record remaining scans and temporary sorts. A SQL `LIMIT` does not prove that D1 scans only one page.

### REQ-004: Larger-catalogue verification

Provide deterministic fixtures at 300 and 30,000 variants in isolated local D1 databases. Preserve the normal development dataset. Compare results with a trusted oracle. Check first, middle, and last reachable pages, tied values, empty pages, all-term fallback, and repeated reads. Keep the existing maximum page number of 1000. Use filtered subsets when checking traversal through the final matching row of a larger fixture.

Record baseline and changed query timings on the same machine and fixture. Record warm-up, measured runs, median and p95, page size, query shape, environment, and revision. Record D1 row-read metadata when available. The required gates are correct results, at most `limit + 1` rows returned per candidate query, and no Worker-side full-set sorting. Timings are measurements, not a production latency guarantee.

### REQ-005: Session ownership

Create local demo session credentials through a documented setup command. Use random bearer credentials. Store a digest rather than the raw credential. Each credential identifies one application session and its cart. Resolve ownership from the HTTP authorization context for both MCP and REST.

Do not accept an owner or session ID from tool arguments as authorization. A missing or invalid credential cannot access cart or checkout operations. A valid credential cannot access another session's checkout. Catalogue reads retain their current access rules. Application sessions are distinct from MCP transport sessions.

These credentials demonstrate local session isolation. They do not establish a person's identity or replace production account authentication. Keep the server bound to loopback.

### REQ-006: Cart operations

Provide `get_cart`, `set_cart_item`, and `remove_cart_item`. A new session has an empty cart at version zero. Identify items by catalogue variant ID. Count purchases in sales packages, not bottles or other contents inside a package.

Setting quantity means assigning an absolute positive integer. Removal is a separate operation. Reject unknown variants, invalid quantities, and quantities above current simulated stock. Keep at most fifty distinct variants per cart. Reject unsafe integer money calculations.

### REQ-007: Atomic version checks

Require `expected_version` for cart changes and checkout preparation. Compare and write atomically in D1. A successful cart content change increases the version once. A stale request returns `VERSION_CONFLICT` with guidance to read the current cart. It does not overwrite newer content.

A repeated absolute assignment must not add quantities. Two concurrent changes using the same starting version cannot both change the cart. A version conflict and an idempotent replay are distinct outcomes.

### REQ-008: Backend facts and totals

Read current catalogue prices, stock, package quantities, and known delivery ranges in backend code. Never accept authoritative prices, totals, stock, or currency from the model. Return integer SGD cents, line totals, merchandise subtotal, and the cart version.

An existing cart may contain an item that later becomes unavailable. Report the item problem. Do not silently remove it or prepare a valid checkout from it. Unknown delivery remains unknown. Merchant facts remain labelled simulated.

The current catalogue has no shipping charge or tax rules. Return unavailable shipping, tax, and final payable amounts as null. Identify the merchandise subtotal clearly. Do not present it as a complete payable total.

### REQ-009: Contact and address validation

Checkout preparation requires recipient name, contact email, address line 1, city, country code, and postal code. Support optional address line 2. Trim and bound strings. Validate the email format and country-code shape. Do not claim that syntax validation proves an address is deliverable or an email is owned.

Return structured missing or invalid field information. The agent can use this information to ask the user for the required data. Validate stock and prices again when preparing checkout. Reject an empty cart.

### REQ-010: Durable checkout summary

`start_checkout` creates a durable snapshot of cart items, package counts, unit prices, line totals, merchandise subtotal, contact, address, and dataset version. Bind it to the owner session and cart version. Return a checkout ID, snapshot digest, and `AWAITING_USER_CONFIRMATION` state.

`get_checkout` returns the owner-scoped snapshot and its current validity. Any later cart content change makes an earlier summary `STALE`. A catalogue change that changes its items' price, availability, or known delivery facts also makes it stale when checked. Keep the stored snapshot intact. A fresh proposal requires a new preparation action.

Neither checkout tool reports confirmed, ordered, reserved, or paid. The agent must present the summary for review. Binding actual user approval to a current snapshot requires the later trusted confirmation channel.

### REQ-011: Idempotent preparation

Require an `idempotency_key` for `start_checkout`. Scope the key to the owner session and a single checkout-preparation action. Persist a request fingerprint and the resulting checkout ID. Enforce uniqueness in the database. Commit the key record and checkout snapshot atomically.

The same key and request return the same checkout ID after success, including a retry after a lost response. Resolve a completed replay before rejecting a now-stale expected cart version. The response must report the snapshot's current validity. The same key with different request content returns `IDEMPOTENCY_CONFLICT`. A new purchase proposal uses a new key.

Concurrent duplicate requests create one snapshot. Do not use a separate unlocked read-then-insert check as the duplicate guard. Do not extend this guarantee to third-party systems.

### REQ-012: Shared contracts and adapters

Add exactly five cart and checkout tools. Keep the existing three catalogue tools. Both adapters use the same schemas and business services.

| MCP tool           | REST operation                            | Input purpose                                                            |
| ------------------ | ----------------------------------------- | ------------------------------------------------------------------------ |
| `get_cart`         | `GET /agent/v1/cart`                      | Read the authenticated session's cart                                    |
| `set_cart_item`    | `PUT /agent/v1/cart/items/:variant_id`    | Set absolute `quantity` with `expected_version`                          |
| `remove_cart_item` | `DELETE /agent/v1/cart/items/:variant_id` | Remove an item with `expected_version`                                   |
| `start_checkout`   | `POST /agent/v1/checkouts`                | Prepare from `expected_version`, contact, address, and `idempotency_key` |
| `get_checkout`     | `GET /agent/v1/checkouts/:checkout_id`    | Read an owned checkout snapshot and its validity                         |

Use strict input schemas and explicit output schemas. Map REST path values into the same service inputs as MCP. Apply the existing bounded-body pattern to new write routes. Tool descriptions must explain package counts, side effects, retry rules, and the proposal state. Read tools are read-only. Write annotations must describe their actual behavior. Annotations are not authorization controls.

Use structured `ok`, result, and error fields. Define errors for invalid input, authentication, unknown or inaccessible resources, empty carts, unavailable quantities, missing checkout fields, version conflicts, idempotency conflicts, and storage failures. Include safe corrective guidance. REST and MCP must agree on the business outcome. MCP domain failures use `isError: true`.

### REQ-013: Persistence and data safety

Use ordered D1 migrations for sessions, carts, items, checkout snapshots, and idempotency records. Preserve existing catalogue IDs and source facts. A normal Worker restart preserves cart and checkout state. Use atomic D1 operations for ownership checks and state changes.

Keep synthetic scale data and evaluation sessions separate from normal development records. Document reset behavior. Never run a destructive fixture reset on the normal database. Repeated catalogue seeding must not silently delete carts or checkout history.

### REQ-014: Tracing and privacy

Associate HTTP requests with service execution. Record operation name, duration, outcome, safe resource IDs, version, and error code as applicable. Log an idempotent replay as a replay. Separate HTTP success from business success.

Do not log bearer credentials, credential digests, raw idempotency keys, names, email addresses, postal addresses, or full request and response bodies. Sanitize client evidence and evaluation reports. Extend the current trace code only as needed for the new result types.

### REQ-015: TDD and EDD

Write failing behavior tests before nontrivial implementation. Use real local D1 for migrations, atomic state changes, concurrency, persistence, and shared adapter behavior. Test through actual MCP HTTP for discovery, authorization context, calls, and structured results.

Keep the existing twelve catalogue evaluation tasks and three attempts per task. Keep their gate of at least 33/36 passes, zero factual or hard-constraint violations, and zero unresolved infrastructure failures. Add the eight tasks defined in the design, with three attempts each. The new gate is at least 22/24 passes and zero ownership, money, quantity, duplicate-write, or false-completion violations. Freeze task prompts and scoring before the measured run.

Score actual calls and final database state. Do not require a fixed tool sequence. Test concurrency and lost-response recovery deterministically. External-agent evaluation verifies recovery when the runtime receives a controlled conflict or retry outcome. Preserve the user's normal Codex configuration.

### REQ-016: Documentation and delivery

Update English and Chinese READMEs, English tool documentation, and isolated client setup instructions. Save sanitized Inspector and real Codex evidence. Keep task progress and actual check results in `status.md`.

Use separate English Conventional Commits for Part A and Part B. Push approved implementation directly to `main`. Run the existing required checks and build. Check the actual hosted CI result. Mark this Spec Done only after both parts pass acceptance and the final revision passes CI.

## 4. Acceptance scenarios

| ID     | Requirement | Given / When / Then                                                                                                                                                             | Verification                                     |
| ------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| AC-001 | 001, 003    | Many rows match. Request a small page. D1 returns at most `limit + 1` rows per candidate query. The Worker does not sort the full match set.                                    | Real D1 test, query inspection, and metadata     |
| AC-002 | 001, 002    | The dataset is unchanged. Traverse tied-price, relevance, and unit-price pages. Results match the oracle without gaps or duplicates.                                            | Real D1 integration tests                        |
| AC-003 | 001         | All-term matches exist only on earlier pages. Request an empty later page. The search stays all-term and does not switch to fallback.                                           | Service, REST, and MCP regression tests          |
| AC-004 | 002         | Quantities produce equal or very close ratios. Sort by unit price. Exact order and variant-ID ties match the oracle.                                                            | Boundary and differential tests                  |
| AC-005 | 003, 004    | Use 300 and 30,000 synthetic variants. Run the fixed query set. Record correct results, bounded row returns, query plans, and comparable timing reports.                        | Isolated scale harness                           |
| AC-006 | 005, 012    | Use two sessions and an unauthenticated client. Try cart and checkout access. Each valid session sees only its resources. Unauthorized calls fail.                              | D1, REST, and real MCP HTTP tests                |
| AC-007 | 006, 008    | Select a multipack. Set quantity to two, then repeat. The cart contains two sales packages. Totals use backend prices.                                                          | Business and adapter tests                       |
| AC-008 | 006, 009    | Use an unknown variant, excessive quantity, empty cart, or incomplete contact data. The operation returns useful errors and creates no checkout.                                | Negative-path integration tests                  |
| AC-009 | 007         | Send two concurrent mutations with one starting version. At most one content change succeeds. The other cannot overwrite it.                                                    | Concurrent real D1 test                          |
| AC-010 | 008, 010    | Change a catalogue price or stock after adding an item. Prepare checkout. The backend returns current facts or blocks the proposal.                                             | Real D1 business tests                           |
| AC-011 | 009, 010    | Submit valid checkout data. Read the snapshot. IDs, package counts, subtotal, address, owner, version, and digest agree with stored state. State is awaiting user confirmation. | D1 and adapter tests                             |
| AC-012 | 010         | Change the cart or relevant catalogue facts after preparation. Read the old snapshot. It is stale and its stored content stays intact.                                          | Business tests and agent task                    |
| AC-013 | 011         | Commit checkout, discard the response, and retry the same request. The same checkout ID returns and one snapshot exists. Concurrent duplicates have the same result.            | Lost-response and concurrency tests              |
| AC-014 | 011         | Reuse a successful key with different content. The service returns an idempotency conflict and keeps the original snapshot.                                                     | D1 and adapter tests                             |
| AC-015 | 013         | Apply migrations and restart the Worker. Catalogue IDs, carts, summaries, and replay records remain valid. Fixture runs leave normal data intact.                               | Migration, restart, and fixture isolation checks |
| AC-016 | 014         | Run successful, rejected, and replayed operations with test contact details. Trace IDs join correctly and logs contain no protected values.                                     | Log assertions and evidence inspection           |
| AC-017 | 012, 015    | Connect Inspector and isolated Codex. Discover eight tools and run the fixed suites. Calls, outcomes, database state, and gates pass. Normal client settings stay unchanged.    | Inspector evidence and EDD reports               |
| AC-018 | 016         | Complete both parts. Check bilingual guides, English contracts, commits, and hosted CI. Every requirement has evidence.                                                         | Documentation review and real CI result          |

## 5. Delivery dependencies

Local deterministic work uses the existing toolchain and needs no new paid service. Real agent evaluation needs the existing authenticated Codex CLI and available account quota.

Part A must pass its correctness and scale gates before Part B implementation starts. The exact SQL unit-price representation must pass the independent numeric oracle before it is accepted. Record the chosen representation in the design. No benchmark result or implementation completion is claimed by this document.
