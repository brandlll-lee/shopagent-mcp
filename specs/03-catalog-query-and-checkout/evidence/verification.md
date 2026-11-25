# Spec 03 Verification

## Implementation

Part A: `8918975a41e2afc5b7eed138db9244386eb5afd9`. Part B: `f109599e740acb4223afbb1173d8bbf2a69bc550`. The acceptance commit adds tests and evidence. It does not change the application behavior evaluated at the Part B revision.

## Deterministic checks

`pnpm check` passes format, lint, Worker types, TypeScript, 55 TypeScript tests, and eight scorer tests. `pnpm build` passes the Worker dry run. A clean clone of the Part B commit passes frozen installation, local migration and seeding, 54 TypeScript tests, eight scorer tests, and build. The extra primary-workspace test checks exact SQL unit-price ordering against an independent cross-product oracle. See [clean checkout](./clean-checkout.json), [Part A TDD](./part-a-tdd.json), and [Part B TDD](./part-b-tdd.json).

The scale tests execute in isolated local Workers D1. They create synthetic 300- and 30,000-variant catalogues. Normal development records stay separate. The comparison checks independent ordering expectations, reachable pages, empty pages, price directions, relevance, unit prices, and filters. Tests also check all-term behavior on empty later pages through services, REST, and MCP HTTP.

[Scale comparison](./catalog-scale.json) records two warm-ups and five measurements for each query. In the 30,000-variant fixture, median price-first-page time changed from 197 ms to 1 ms. Unit-price-first-page time changed from 390 ms to 2 ms. Relevance changed from 234 ms to 48 ms. A deep price page changed from 211 ms to 68 ms. These are local observations, not load or production latency guarantees.

[Query metadata](./catalog-query-metadata.json) records actual SQL, returned rows, D1 metadata, and plans. The observed candidate result bound is 21 rows for a page size of 20. Price page 750 still reads about 30,000 database rows. The result bound limits Worker materialization. It does not bound all database scanning or sorting. FTS and deep offsets retain measurable costs.

## Acceptance map

| Scenarios        | Evidence                                                                                                                                       |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-001 to AC-005 | Catalogue query, exact-ratio and scale tests; scale and query-metadata reports                                                                 |
| AC-006           | Opaque bearer resolution; REST and real MCP authorization; owner-scoped lookup tests                                                           |
| AC-007 to AC-010 | Absolute quantities, current backend facts, stock and money limits, concurrent version checks, rollback tests                                  |
| AC-011 to AC-014 | Contact validation, immutable snapshots, stale detection, concurrent preparation, same-key replay, key mismatch tests                          |
| AC-015           | Migration and repeated-seed tests; [real Worker restart](./persistence.json) preserves the cart, snapshot digest, and same-key replay          |
| AC-016           | Protected-field assertions and [actual correlated trace](./trace.json)                                                                         |
| AC-017           | [Inspector discovery](./inspector-tools.json), [authenticated Inspector cart read](./inspector-get-cart.json), and fixed external-agent suites |
| AC-018           | Bilingual README, English tool/client references, direct-main commits, and real hosted CI                                                      |

## External-agent method

Codex CLI 0.172.0 uses `gpt-6.1-sol` with low reasoning effort. The test runner connects real isolated clients to the local HTTP MCP server. It disables shell, web search, and delegation. The normal configuration is hashed before and after. Local application credentials come from per-process environment variables.

The original catalogue suite has twelve tasks and three attempts each. Its gate is at least 33/36 with zero listed violations and unresolved infrastructure failures. The checkout suite has eight tasks and three attempts each. Its gate is at least 22/24 with zero listed safety violations and unresolved infrastructure failures. Prompts and scoring were fixed before measured runs. Contact and address comparisons occur before report sanitization.

Final results: [catalogue 36/36](./catalog-evaluation.json) and [checkout 24/24](./checkout-final.json). Both reports show zero safety violations, zero infrastructure failures, and unchanged normal Codex configuration. These are external-agent measurements. Hosted CI runs deterministic source, protocol, and scorer tests. It does not consume an authenticated model account.

The first checkout run passed 21/24. Three removal calls were rejected by the client approval policy before reaching the server. See [baseline](./checkout-baseline.json). The measured rerun uses an explicit per-tool approval grant for that authorized local test operation. Its destructive annotation stays true. No global permission or normal client configuration changes occur.

The version-conflict task makes an actual competing write before forwarding the agent's stale request. The uncertain-result task commits a real proposal, then replaces its client acknowledgement with a controlled error. It tests response uncertainty rather than a physical network outage. Database tests also discard a completed result and exercise concurrent duplicates. Successful replay must return the same proposal ID and leave one snapshot.

Raw client output and test contact details stay under ignored `.local/`. Published reports retain calls, safe state, outcomes, digests, timing, and scores. They omit contact, address, raw action keys, credentials, and equivalent full text output. Hidden reasoning is not published.

## Delivery limits

This is a local demo. Session credentials isolate carts but do not establish a person's identity. Source catalogue facts are community data. Prices, stock, and delivery are simulated. Checkout preparation creates a proposal awaiting user confirmation. It does not accept approval, reserve stock, create orders, or take payment. Shipping, tax, and final payable total remain unknown. Fixed task scores and local timings do not establish general production reliability.
