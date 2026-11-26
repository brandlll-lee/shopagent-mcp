# Spec 06 Design

## Request flow

Extend `src/index.ts` with exact matches for `/llms.txt` and `/products.json`. Keep host and Origin validation before dispatch. Apply the existing hosted limiter to these routes. Dispatch public reads before session lookup. The public route must not query the session table.

Keep protected `/mcp` and `/agent/v1/` routing unchanged. Keep the Stripe webhook path outside the interactive limiter. Return public GET responses with a request ID and `Cache-Control: no-store`. Return `Allow: GET` for unsupported methods.

The discovery response is generated from application documentation and the current request origin. Existing request validation establishes that origin. It has no D1 dependency. Its content type is `text/plain; charset=utf-8` and its body uses Markdown.

The feed response uses `application/json`. Parse only the two documented query parameters. Reject repeated parameters before object conversion. Validate integer strings and bounds before the catalogue query.

## Catalogue reuse

Call the existing `searchProducts` service with an empty query, fixed `sort: "price"`, and validated page arguments. Reuse `searchResultSchema`, `summarySchema`, `quantitySchema`, and `termsSchema` in `src/catalog/contracts.ts`.

The response retains the existing search envelope: `ok`, `terms`, `products`, `interpreted_query`, `effective_filters`, `page`, and `next_page`. Fixed feed requests report browse interpretation and their actual effective settings. This keeps the feed and MCP meanings aligned.

The current service orders by price and variant ID in SQL. It fetches `limit + 1` candidates and derives `next_page`. Keep that path. Do not collect all rows and page them in JavaScript. Do not add a second normalization path or store an exported catalogue file.

Ordinary feed reads include out-of-stock variants. Their stock fields retain the current simulated meaning. Publication reflects all current catalogue rows. If a local evaluation seed is installed, its synthetic rows keep `source_type: "synthetic_fixture"`. Hosted acceptance must use the ordinary thirty-record seed.

Catalogue metadata describes the imported dataset. Live reads reflect committed values, but separate page requests do not share a database snapshot. The guide tells consumers to follow all pages and requery MCP before a purchase decision.

## Documentation layout

| File or endpoint      | Purpose                                       | Content source                                         |
| --------------------- | --------------------------------------------- | ------------------------------------------------------ |
| `docs/agent-guide.md` | How to connect and complete the shopping flow | Existing services, client commands, and tool contracts |
| `docs/tools.md`       | Input, result, effect, and error reference    | Existing schemas and business rules                    |
| `docs/clients.md`     | Client configuration instructions             | Verified Inspector and isolated Codex commands         |
| `/llms.txt`           | Platform identity and document links          | Short maintained text and validated application origin |
| `/products.json`      | Public product catalogue                      | Existing D1 catalogue service                          |

Use published raw Markdown links under `https://raw.githubusercontent.com/brandlll-lee/shopagent-mcp/main/` for repository documentation. Use the application origin for `/mcp` and `/products.json`. Check documentation links after the delivery commit is pushed. No document-serving framework is required.

Give the guide one purpose: complete a shopping task. Link to the tool reference for full parameter tables. Link to deployment instructions for operator setup. Explain that source URLs identify provenance and that simulated offer data does not promise delivery.

The two READMEs provide English and Chinese summaries with links to the same English guide. Do not duplicate the full reference tables. Document the feed's public access and two-page ordinary example explicitly.

## Changes by file

| Location                                                           | Planned change                                                                                                            |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts`                                                     | Add the two public paths and their direct dispatch. Preserve existing authorization and logging.                          |
| `src/catalog/contracts.ts`                                         | Reuse current response schemas. Add only feed-specific input validation that the existing schema cannot express directly. |
| `docs/agent-guide.md`                                              | Add the task guide.                                                                                                       |
| `README.md`, `README.zh-CN.md`, `docs/clients.md`, `docs/tools.md` | Link the guide and document discovery, feed access, and unchanged shopping authorization.                                 |
| `tests/`                                                           | Add public HTTP, real D1, privacy, pagination, failure, and MCP-consistency checks.                                       |
| `evals/`, `scripts/`                                               | Add frozen discovery tasks, answer schema, scorer checks, and a real-agent runner. Reuse existing client setup.           |
| `scripts/remote-smoke.mjs`                                         | Verify discovery and feed alongside existing hosted checks.                                                               |
| `specs/06-agent-docs-and-product-feed/`                            | Record status and sanitized delivery evidence.                                                                            |

Prefer direct calls in the entry point. Introduce a helper only when it contains actual shared behavior or substantial rendering. Keep constants with their consumer. No migration, secret, package, tool, or separate configuration is planned.

## TDD plan

Implement one behavior at a time. First observe the missing endpoint or incorrect result. Then add the smallest implementation and run the relevant tests.

1. Discovery returns the correct origin, public links, content type, restrictions, and GET-only behavior.
2. Feed returns the shared response schema and all ordinary variants across bounded pages.
3. Feed rejects invalid, repeated, and unknown parameters before querying product rows.
4. Feed facts match authenticated MCP for the same variant. An isolated price or stock update reaches both paths.
5. Host, Origin, limiter, database failure, and existing invitation checks retain their documented behavior.
6. Owned fixtures and private values never appear in public responses or application logs. Public reads make no shopping writes.

Use real D1 and the exported Worker for normal behavior. Use controlled fixtures only at the existing storage and platform-limiter boundaries. Validate published links with actual HTTP responses during hosted acceptance.

## EDD plan

Freeze the following two tasks before model execution. Add machine-readable prompts and answer fields during implementation. Record their hashes before the first run.

| Task                                        | Starting information                                                                                                                    | Required evidence                                                                                                                                                                                                         |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Discover and query a product                | Hosted `/llms.txt` URL and an environment-backed invitation. Ask for SKU `OBF-0603084459384`.                                           | The agent reads discovery and the linked guide. It connects to the documented MCP endpoint and queries the product. It reports the observed variant, SGD-cent price, simulated offer status, and provenance-link meaning. |
| Read the complete feed and verify a variant | Hosted `/llms.txt` URL and an environment-backed invitation. Ask for the number of catalogue variants and verification of the same SKU. | The agent follows the feed continuation until null. It counts thirty unique variants, checks terms, and compares the selected product with an actual MCP result.                                                          |

Run each task three times with isolated client settings. Reuse `scripts/codex_client.py`. Allow only the document and feed reads plus the three catalogue MCP tools needed by these tasks. Record HTTP and MCP evidence through an explicit client or recording boundary. No tool may replace the target HTTP responses with prepared success data.

The scorer checks the requested URLs, actual successful reads, tool identity and arguments, observed variant facts, page completion, unique count, and answer fields. It rejects skipped guide reads, incomplete feeds, invented prices, fabricated storefront links, and false paid or reserved claims. Add deterministic scorer tests for these failures.

Do not put invitations into URLs, prompts, logs, or public reports. Keep full client output under ignored `.local/`. Publish sanitized HTTP paths, document hashes, tool names, timings, scores, model and client versions, and the checked revision. Verify normal Codex configuration before and after the run.

## Release checks

Run all deterministic checks and the Worker build. Run the six new attempts and the existing four agent gates. Keep ordinary hosted data separate from local synthetic fixtures.

Extend `scripts/remote-smoke.mjs` to check public discovery, the feed schema and continuation, and the unchanged private boundary. Use the existing gated GitHub deployment. Check published document links after push and retain actual cloud results. Mark delivery complete only after hosted CI and acceptance pass.

## Writing and design references

These references were read during scope preparation. They guide the draft and later implementation.

- [Minimize Reader Load](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-minimize-reader-load/SKILL.md): keep the data source and mutation points visible. Remove forwarding layers that add no behavior.
- [Technical Writing](https://github.com/cursor/plugins/blob/main/pstack/skills/technical-writing/SKILL.md): separate instructions from reference. Use concrete names and one idea per sentence.
- [Unslop](https://github.com/cursor/plugins/blob/main/pstack/skills/unslop/SKILL.md): remove filler, invented terms, and repeated claims.
- [llms.txt proposal](https://llmstxt.org/): publish concise platform context and readable documentation links. Treat it as a proposal rather than a client compatibility guarantee.

The product feed is this project's JSON contract. It does not claim compatibility with a marketplace or advertising feed format.

## Approved execution boundaries

The user selected isolated OpenCode 1.19 with the official DeepSeek V4.1 Flash API after the Codex provider failed. Use API model `deepseek-flash` at `https://api.deepseek.com`. Keep the frozen tasks, answer fields, scoring, and thresholds. The client adapter must preserve actual tool inputs and outputs. Reports must name the actual client and model. Runtime-only credential references may authenticate HTTP. Secrets must not enter model prompts, business-tool arguments, tool-call text, or published evidence. Check normal Codex and OpenCode file hashes before and after each attempt. Disable built-in tools, external plugins, and sharing. Use independent per-attempt config, data, cache, and state directories.

Use the existing local TDD boundary for red tests. Push only coherent changes that pass deterministic checks. The live hosted runtime stays on its checked release until the implementation commit deploys.

Real-agent document reads use a small evaluation-only stdio MCP reader. Its read_public_url tool performs actual GET requests to the configured public discovery and feed paths or the published repository Markdown links. It records response bodies, hashes, status, and request IDs in private evidence. It sends no invitation header. The shopping connection uses the actual hosted MCP endpoint and exposes only its three catalogue tools to these evaluation processes. This reader is a test client capability, not a shopping-server tool.

Apply [Outcome-Oriented Execution](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-outcome-oriented-execution/SKILL.md) at the local red, coherent deployment, and final acceptance boundaries. Apply [Redesign From First Principles](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-redesign-from-first-principles/SKILL.md) by making public reads explicit before session lookup and keeping D1 as the single catalogue source.
