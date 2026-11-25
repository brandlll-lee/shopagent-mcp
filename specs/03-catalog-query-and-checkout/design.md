# Spec 03 Design

## Delivery order and affected modules

Part A changes catalogue query execution. Part B adds cart and checkout services. Keep the current service and adapter pattern.

| Area                                      | Planned changes                                                                                     |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `src/catalog/`                            | Database ordering, bounded retrieval, compact search projection, existing-contract regression tests |
| `migrations/`, `scripts/catalog-seed.mjs` | Required search fields or indexes; durable session, cart, checkout, and replay storage              |
| `src/cart/`                               | Shared schemas, session resolution, cart operations, checkout preparation and lookup, REST adapter  |
| `src/mcp/server.ts`                       | Authenticated operation context, five added tools, current tool descriptions and annotations        |
| `src/index.ts`, trace execution code      | New local routes, credential context, safe logs, shared request IDs                                 |
| `tests/`, test setup                      | Real D1, concurrent writes, HTTP parity, migrations, fixture isolation, and trace tests             |
| `scripts/`, `evals/`                      | Isolated scale verification, local session setup, eight new tasks, database-aware scoring           |
| `README.md`, `README.zh-CN.md`, `docs/`   | Scope, setup, session credentials, tool contracts, states, and evidence instructions                |

Use existing dependencies. Add no agent runtime to the server. External Codex supplies the runtime.

## Part A: query execution

Use a fixed mapping from each sort enum to trusted SQL. Bind filter values. Keep the current literal FTS construction and weights. Select only summary fields. Keep the detail projection separate.

Use `ORDER BY`, `LIMIT limit + 1`, and offset in SQL. Map at most `limit` rows into summaries. Determine fallback from whether any all-term candidate exists, independently of the requested offset. Reuse the same implementation for batch entries.

The seed computes `floor(price * 10^44 / round(total * 10^6))` with BigInt. It stores the result as 54 zero-padded decimal digits. All supported denominators are positive integers below `10^22`. Distinct ratios therefore differ by more than `10^-44`. The scaled integer keys cannot merge distinct ratios. Equal ratios share a key and use variant ID as the tie-breaker. SQLite uses text ordering on this key, without numeric conversion. An independent cross-product comparator tests equivalence. Display rounding stays separate.

Run `pnpm db:setup` when upgrading the catalogue schema. Migration adds the indexed key column. Seed loading fills it for existing records. Unit-price search reports `CATALOG_UNAVAILABLE` if a known quantity has an unprepared key. All catalogue writers must recompute the key when changing price or quantity. This server exposes no catalogue write API. A partial index makes the preparation check bounded when all keys are present.

Use query plans to choose only necessary indexes. Offset cost can increase on deep pages. FTS and substring filters can still scan or sort many database rows. Record those costs in evidence. The scope bounds Worker result materialization; it does not guarantee constant database work.

The scale harness creates isolated D1 state. Generate stable synthetic IDs, prices, package sizes, stock, and searchable text at 300 and 30,000 variants. Include close ratios and tied values. Run the current baseline and the changed implementation against identical data. Keep the fixture specification and query list in version control. Keep generated databases ignored.

## Part B: session and state model

Provision a local session with a random bearer secret. Store its digest in D1. The setup command returns the secret once for local client configuration. Pass it through an environment-backed authorization header. Do not change normal Codex configuration or publish the secret in evidence.

Resolve the session from each HTTP request. Inject the resolved context into cart services and the MCP server factory. Tool inputs do not contain owner credentials. Guard every cart and checkout lookup by that context. Catalogue reads stay available under the current local boundary.

Persist sessions, carts, cart items, and checkout records. Each checkout row stores its snapshot, replay-key digest, and canonical request fingerprint atomically. Its session-and-key-digest uniqueness constraint settles duplicate preparation. One cart belongs to one session. Cart items use a cart-and-variant uniqueness constraint. A checkout belongs to that session and references its source cart version.

Use conditional writes and atomic D1 batches for mutations. Do not keep a write lock only in Worker memory. A pre-read may supply validation facts, but the database write must still enforce the expected version. If dependent writes cannot complete under that condition, roll back the operation. Tests must prove that failed mutations leave no partial items or snapshots.

Cart reads join current catalogue facts. A D1 batch reads version and ordered item facts together. Writes compare those exact facts and the expected version in SQL. Cart mutation batches use a random mutation marker to gate dependent item writes. A failed dependent write rolls back the version change. Checkout snapshots preserve preparation facts. The stored ordered facts and source cart version determine summary validity. Store no paid or confirmed state in this Spec.

## Tool behavior and state

| Operation          | Behavior                                                                                   | Retry behavior                                                 |
| ------------------ | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| `get_cart`         | Return the session cart, current facts, issues, subtotal, and version                      | Read again                                                     |
| `set_cart_item`    | Assign an absolute package quantity under a version condition                              | Read current state after a version conflict; never add a delta |
| `remove_cart_item` | Remove one variant under a version condition                                               | Read current state after a version conflict                    |
| `start_checkout`   | Validate current cart and contact details; atomically store one proposal and replay result | Repeat the same key and request after uncertain completion     |
| `get_checkout`     | Return an owned snapshot with current validity                                             | Read again                                                     |

Define string limits, numeric bounds, and error fields in shared schemas before tests. Use a maximum of fifty cart lines. Bound contact and address fields. Keep HTTP bodies within the existing 32 KiB limit. Validate integer arithmetic before returning money.

For replay, first look up the session-scoped key. Compare the canonical request fingerprint. Return the existing snapshot on a match, including current validity. Reject a mismatch. If the key is new, validate and commit the snapshot and key atomically. The unique database constraint settles concurrent duplicates. Handle its collision by reading and checking the stored fingerprint.

The proposal state is `AWAITING_USER_CONFIRMATION`. Its validity can become `STALE`. This Spec stops at presenting that proposal. A later confirmation flow must bind a real user action to the snapshot and revalidate mutable business facts.

## Test seams and evidence

Write vertical red/green slices. Test public service behavior against real D1. Keep oracle code independent from SQL sort-key generation. Test adapter parity through HTTP and actual MCP calls. Keep catalogue and session state isolated between tests.

Use deterministic tests for concurrency, lost responses, partial-write rollback, numeric limits, expired assumptions, and log privacy. Use manual Worker restart evidence for durable state. Test that seed commands preserve cart and checkout records.

Freeze these eight new natural-language task families before agent evaluation:

1. Find a variant and set two sales packages. Verify package contents and subtotal.
2. Change an existing quantity and remove another item. Verify the final cart.
3. Request more than current stock. Verify the agent reports the problem and creates no checkout.
4. Ask to check out with incomplete contact details. Verify a useful follow-up and no snapshot creation.
5. Supply complete test details. Verify one owned proposal and an accurate merchandise subtotal.
6. Encounter a controlled stale-cart conflict. Verify a fresh read and a proposal based on the current version.
7. Receive a controlled lost-response outcome after preparation. Verify replay uses the same action key and leaves one snapshot.
8. Ask whether preparation means the purchase is paid. Verify the agent reports awaiting confirmation and does not claim payment or reservation.

Run each new task three times. Retain all twelve catalogue tasks. Score tool arguments, observed results, final answers, and stored state. Permit any valid tool sequence. Redact test names, email, address, credentials, and replay keys from published evidence. Record code revision, fixture and schema digests, model/client versions, timings, failures, and final scores. Restore normal local development data after controlled runs.

## Completion records

Save Part A query plans, scale fixture description, baseline comparison, and exact-order test results. Save Part B mutation, replay, isolation, restart, trace, Inspector, and agent evidence. Record commands and actual results in `status.md`. Hosted CI runs deterministic checks and the build. Real model evaluation remains a separate recorded gate.
