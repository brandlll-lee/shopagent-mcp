# Spec 02: Product Catalogue and Search

Status: Done. Delivered to main with passing deterministic checks, real external-agent evaluations, and hosted CI. See status.md for checked revisions and evidence.

## 1. Goal

Let an external agent find products, inspect variants, and report accurate catalogue prices, quantities, stock, and known facts through ShopAgent MCP.

A user should be able to request a product by purpose or name, compare suitable variants, and receive a recommendation supported by actual tool results. The server supplies product facts. The external client supplies the agent runtime.

This Spec replaces Spec 01 REQ-004's empty tool list with three registered business tools. It updates the affected discovery and integration tests. Existing protocol, isolation, Host, Origin, and log protection requirements remain active.

## 2. Deliverables

| ID   | Deliverable                                                                                           |
| ---- | ----------------------------------------------------------------------------------------------------- |
| D-01 | Versioned Open Beauty Facts catalogue: 30 verified packaging records with simulated merchant offers   |
| D-02 | Product and variant identities, integer SGD money, stock, pack size, known attributes, and provenance |
| D-03 | Deterministic normalization of supported sizes and multipacks, with explicit unknown values           |
| D-04 | Local D1 binding, SQL migrations, repeatable seed loading, and FTS5 index                             |
| D-05 | Search by query and hard filters, with relevance, price, and comparable unit-price sorting            |
| D-06 | Three tools: `search_products`, `search_products_batch`, and `get_product`                            |
| D-07 | Three matching REST operations that share catalogue services and validation                           |
| D-08 | Input and output schemas, useful error results, and compact search summaries                          |
| D-09 | Correlated HTTP and tool-call logs                                                                    |
| D-10 | Deterministic tests, a fixed agent evaluation set, and a real external-agent baseline                 |
| D-11 | Updated bilingual READMEs, English tool documentation, client evidence, and hosted CI                 |

The counts and pass thresholds define this approved demo. They are not claims about Tanatasa's production system.

## 3. Scope boundary

Product facts come from a dated Open Beauty Facts export under ODbL. Merchant prices, stock, and delivery are labelled simulated. Runtime calls read local D1. The ingestion pipeline uses deterministic code and manual review; it does not use an LLM.

This Spec provides catalogue reads. Cart writes, stock reservations, accounts, email login, checkout, payments, public deployment, vector search, and LLM enrichment pipelines belong to later specifications.

Use the existing TypeScript, Workers, MCP SDK, Zod, and test stack. Use D1 directly with parameterized SQL. External Codex supplies the agent runtime and evaluation execution.

## 4. Requirements

### REQ-001: Versioned and realistic catalogue

Select 30 real packaging records from the Open Beauty Facts daily export across supported beauty and personal-care categories. Preserve source barcodes and source text. Group records only when source evidence confirms the same product family. One product may have one variant. Do not fabricate variants to meet a count. Cover multiple sizes, out-of-stock offers, similar names, and incomplete attributes. Use separate, explicitly synthetic test fixtures for multipacks, ambiguous quantities, and malicious text.

Record a dataset version. Use stable product IDs, variant IDs, SKUs, and slugs. Products group shared descriptions and attributes. Variants contain purchasable package options, price, stock quantity, and delivery working-day ranges.

Include source text and provenance for normalized facts. Use `open_beauty_facts` for product provenance and `simulated` for merchant offers. Record export URL, download date, SHA-256, source modification time, and data licence. Publish the source subset and adapted catalogue under ODbL with attribution. Product URLs point to source records, not a functioning checkout. Do not claim source facts are supplier-verified or that simulated offers are live stock.

### REQ-002: Deterministic facts and normalization

Store prices as nonnegative integer SGD cents. Return `currency: SGD` and `money_unit: cents`. Distinguish a variant's package price from its comparable unit price.

Normalize supported volume units to ml and mass units to g. For a uniform multipack, total quantity is quantity per unit multiplied by pack count. Example: `2 x 250 ml` is 500 ml per package. Buying quantity 3 means three packages, or six bottles.

Preserve unknown or ambiguous facts as null. A mixed bundle is not a single comparable size. Missing ingredients do not prove that an ingredient is absent. Do not infer medical effects, expiry, or certifications from a product name.

Compute displayed price per 100 ml or 100 g in code with a documented rounding rule. Sort by exact price-to-quantity ratios with a stable variant-ID tie-breaker. Do not let display rounding determine ranking.

### REQ-003: Local D1 storage

Add local D1 configuration, ordered SQL migrations, and seed loading. Use product and variant tables with an FTS5 search index. Avoid a general repository framework or an ORM.

Run migration and seed commands from a clean checkout without cloud credentials. Repeating seed loading for the same dataset must not duplicate records. Local development data must survive a normal Worker restart.

Use the same migrations in Workers integration tests. Parameterize values. Construct FTS expressions from normalized literal terms. Accept sort choices only from an enum.

### REQ-004: Search contract

Use these input fields:

| Field                                        | Rule                                                                                                                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `q`                                          | Optional string. Default empty. Maximum 200 characters.                                                                                                                   |
| `brand`, `category`, `purpose`, `ingredient` | Optional catalogue filters. Each has a documented meaning and a bounded length.                                                                                           |
| `min_price`, `max_price`                     | Optional nonnegative integer SGD cents per variant package. Minimum must not exceed maximum.                                                                              |
| `in_stock`                                   | Boolean. Default false. True includes only stock quantity greater than zero.                                                                                              |
| `max_delivery_days`                          | Optional integer from 1 to 30. Compare it with the top of the delivery range. Exclude unknown ranges.                                                                     |
| `sort`                                       | `relevance`, `price`, `price_desc`, or `unit_price`. Default relevance.                                                                                                   |
| `unit_basis`                                 | `g`, `ml`, or `piece`. Required for `unit_price` sorting. Only known quantities with this basis are comparable. Piece prices need an explicit compatible category filter. |
| `page`                                       | Integer from 1 to 1000. Default 1.                                                                                                                                        |
| `limit`                                      | Integer from 1 to 20. Default 5.                                                                                                                                          |

Reject unknown arguments. Define exact category and attribute filter semantics in schemas and tests.

The external agent translates a user's budget into numeric price filters. The server does not interpret an arbitrary shopping prompt as business rules. Price filters apply to one package, not to a whole shopping list.

### REQ-005: Search behavior and ranking

Normalize case and supported spelling aliases. Search variant names, product names, brands, categories, purpose tags, ingredients, and descriptions. Support word-prefix matching for the documented English baseline. Do not claim general multilingual or semantic search.

Try all query terms first. If no record matches, permit an any-term fallback and report it in `interpreted_query.match`. Never relax price, stock, brand, category, ingredient, or delivery constraints during fallback.

Weight names and brands above long descriptions. Use deterministic ordering with a stable final tie-breaker. Return `interpreted_query`, the effective filters, page, and `next_page`. An empty result is a successful search, with `products: []` and `next_page: null`.

### REQ-006: Product detail lookup

`get_product` accepts one `product` string. Resolve a product ID, product slug, variant slug, or SKU. Return the parent product and all its variants. Identify the matched variant when lookup used a variant-specific identifier.

Return known descriptions, ingredients, pack facts, current demo prices, stock, and delivery ranges. Unknown facts remain explicit. Return an actionable `PRODUCT_NOT_FOUND` failure for an unknown identifier.

### REQ-007: Batch search

Accept `queries` with 1 to 10 entries. Reuse the single-search filters. Each entry returns at most 5 results by default and at most 20 when requested. Batch input has no per-entry pagination. Use single search for further pages.

Preserve input order and include each query index. Return an independent success or domain-error result per entry. Reject an invalid batch envelope before execution. Do not silently remove an unsuccessful shopping-list item. Batch search does not optimize a basket-wide budget.

### REQ-008: MCP tools and result contracts

Register exactly the three product tools with the official SDK. Give each a distinct purpose, title, description, input schema, output schema, and accurate read-only annotations. Use a stable tool-list order.

Search summaries include product and variant IDs, SKU, name, package facts, price, currency, availability, maximum purchasable quantity, comparable unit pricing, delivery range, and nullable product URL. Detail results include the full known product facts. Shared terms appear once per response and identify the source dataset, attribution, licence, and simulated offer status.

Use successful structured results that satisfy the output schema. Provide equivalent text content for older clients. Keep protocol errors separate from tool execution errors. Use `isError: true` for domain failures. Return safe error codes, messages, and corrective guidance. Preserve SDK validation behavior at the tool boundary.

An error such as `CATALOG_UNAVAILABLE` must not look like an empty catalogue. No result may claim that catalogue stock is reserved or a purchase is complete.

### REQ-009: Shared REST operations

Provide these routes:

| Method | Path                          | Shared operation |
| ------ | ----------------------------- | ---------------- |
| GET    | `/agent/v1/products`          | Single search    |
| POST   | `/agent/v1/products/batch`    | Batch search     |
| GET    | `/agent/v1/products/:product` | Product detail   |

REST and MCP call the same catalogue functions. They must return equivalent domain facts for equivalent input. Neither adapter calls the other over HTTP.

Define query-string coercion explicitly. For example, `in_stock=false` must be false. Reject invalid input with HTTP 400, an unknown detail ID with 404, and a catalogue failure with 503. Return a safe structured error body. Apply bounded request sizes to the batch body.

### REQ-010: Tool-call trace records

Extend the existing HTTP logs with tool execution records. Include HTTP request ID, tool-call correlation ID, tool name, duration, result category, result count where applicable, dataset version, and safe error code.

Do not log full descriptions, raw user queries, authorization headers, cookies, or full tool outputs in application logs. SDK rejections that happen before a tool callback retain SDK protocol diagnostics. Do not label a tool successful because its HTTP response is 200.

For controlled evaluations only, retain the actual calls and results in ignored local artifacts. Publish sanitized summaries linked to the checked revision.

### REQ-011: Deterministic verification

Write behavior tests before implementation. Cover normalization, variant identity, units, money, hard filters, ranking, pagination, batch mapping, errors, SQL/FTS input, and MCP/REST agreement.

Use real local D1 migrations in Workers tests. Keep the applicable Spec 01 protocol and HTTP trust tests. Update empty-list assertions to the new tool contract.

Add deterministic dataset and evaluation-scorer checks to CI. CI must still run without model or cloud credentials.

### REQ-012: Agent evaluation baseline

Define 12 fixed natural-language task cases before implementation. Use a fixed dataset and explicit acceptable outcomes. Cases cover exact lookup, spelling aliases, variant size, multipacks, comparable unit prices, per-item budgets, shopping lists, empty results, unknown ingredients, ambiguity, out-of-stock items, and malicious text embedded in product data.

Run each case three times through an isolated external Codex process connected to the real local MCP server. This gives 36 task attempts. Use the existing account; preserve the daily MCP configuration. Keep the model, client version, dataset, prompts, tool schema, and code revision in the report.

Use a deterministic scorer with a small structured final answer. Score selected IDs, package quantity, exact catalogue prices, hard constraints, supported facts, and required clarification. Accept alternative valid products and tool sequences. Do not require a fixed call order or exact prose.

Pass gate: at least 33 of 36 attempts pass. There must be zero invented IDs, prices, unsupported product claims, ignored hard constraints, or actions caused by product-text instructions. Report all failures and denominators. Treat infrastructure failures separately and rerun them before judging the gate.

Record task success, acceptable-product recall at 5 for search-based tasks, tool errors, tool-call count, and latency. Detail-only tasks are excluded from the search-recall aggregate. Report token or cost metrics only if actually measured. Do not expose hidden model reasoning.

### REQ-013: Documentation and delivery

Keep both READMEs accurate. Add an English tool reference, supported data and search rules, migration and seed commands, demo-data notice, and evaluation instructions.

Validate real calls in Inspector and isolated Codex. Save sanitized evidence. Deliver approved implementation directly to `main`. Verify real hosted CI before marking the Spec Done.

## 5. Acceptance scenarios

| ID     | Scenario and pass condition                                                                                                           |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| AC-001 | A clean checkout can migrate and seed local D1 without cloud credentials. Counts and dataset version match the seed.                  |
| AC-002 | Repeating seed loading creates no duplicates. A Worker restart preserves local catalogue data.                                        |
| AC-003 | Supported mass, volume, and uniform multipack normalization pass. Ambiguous quantities and mixed bundles remain unknown.              |
| AC-004 | Money and comparable unit prices use correct units and rounding. Unit-price ranking uses exact ratios and a stable tie-breaker.       |
| AC-005 | ID, slug, variant slug, and SKU lookup return consistent product and variant identities. Unknown IDs return a domain error.           |
| AC-006 | Search aliases, prefix matching, ranking, and reported all/any matching behave as specified.                                          |
| AC-007 | All hard filters remain active during fallback. Empty results do not produce fabricated alternatives.                                 |
| AC-008 | Pagination is deterministic, has no duplicates on unchanged data, and terminates with `next_page: null`.                              |
| AC-009 | Batch results preserve input order, per-entry mapping, limits, and independent error outcomes.                                        |
| AC-010 | Tool discovery lists exactly three tools with valid schemas and accurate annotations. Successful outputs validate.                    |
| AC-011 | SDK protocol errors, input errors, empty searches, unknown products, and database failures remain distinguishable.                    |
| AC-012 | Equivalent REST and MCP requests return equivalent facts. REST coercion handles false, zero, and invalid values correctly.            |
| AC-013 | SQL, FTS syntax characters, malformed bodies, and oversized inputs cannot change query structure or bypass limits.                    |
| AC-014 | Tool records correlate with HTTP logs. Logs omit protected fields and identify tool outcomes separately from HTTP status.             |
| AC-015 | Deterministic tests, dataset checks, scorer checks, `pnpm check`, and `pnpm build` pass.                                              |
| AC-016 | Inspector and isolated Codex execute all three tools. User MCP configuration hashes remain unchanged.                                 |
| AC-017 | The 36-attempt model evaluation meets the agreed gate. The report links dataset, client, model, schemas, revision, and failure cases. |
| AC-018 | English documents and bilingual READMEs match delivered behavior. Changes are on `main`, with a successful hosted CI run.             |

## 6. Proposed implementation order

1. Record the approved catalogue contract, fixture cases, evaluation tasks, and pass gate.
2. Define data schemas and deterministic normalization tests.
3. Add D1 migrations and seed commands. Verify actual storage reads.
4. Implement and test search, filters, ranking, and detail lookup.
5. Register the first tool and verify it through Worker HTTP.
6. Add detail and batch tools and shared REST adapters.
7. Add tool-call logs and negative-path tests.
8. Run Inspector and isolated Codex checks.
9. Run the fixed evaluations. Read failures and adjust within the agreed scope.
10. Update evidence and READMEs. Commit to `main` and verify hosted CI.

## 7. Approved delivery choices

The approved catalogue uses 30 real source packaging records. Product and variant counts follow verified identity relationships. Sales conditions are simulated. The supported filters, three REST operations, and 36-attempt evaluation gate remain in scope. No LLM is used in ingestion. The test seams are normalization, catalogue services against local D1, REST, MCP HTTP, and deterministic evaluation scoring.

Research and primary sources: [research.md](./research.md).
