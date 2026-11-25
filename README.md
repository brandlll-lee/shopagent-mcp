# ShopAgent MCP

[简体中文](./README.zh-CN.md)

A local MCP server for product search and comparison. Codex or another MCP client provides the agent runtime. This server provides catalogue tools, matching REST operations, local D1 storage, and correlated execution logs.

## Catalogue

Thirty real packaging records come from Open Beauty Facts. The catalogue has thirty products and thirty variants across shampoo, soap, toothpaste, face cream, and deodorant. Source names, brands, quantities, ingredients, and provenance are preserved. Prices, inventory, and delivery are **simulated**. Source links are references, not checkout links.

Contains data from [Open Beauty Facts](https://world.openbeautyfacts.org/), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1.0/). See [data provenance and licensing](./data/README.md). Data normalization and server-side search do not use an LLM.

## Quick start

Requirements: Node.js **22.23.4**, pnpm **10.20.0**, and Python **3.11+** for evaluation checks and optional source import. Local development and deterministic checks need no Cloudflare account or API credentials.

```sh
pnpm install --frozen-lockfile
pnpm db:setup
pnpm dev
```

The MCP endpoint is **http://127.0.0.1:8787/mcp**. Wrangler listens on loopback. Local D1 persists under `.wrangler/` across normal restarts. `db:setup` creates tables and installs the fixed demo catalogue. Repeating it does not duplicate records.

## Tools and REST

| MCP tool                | REST operation                    | Purpose                                                     |
| ----------------------- | --------------------------------- | ----------------------------------------------------------- |
| `search_products`       | `GET /agent/v1/products`          | Filter, rank, and page purchasable variants.                |
| `search_products_batch` | `POST /agent/v1/products/batch`   | Search 1–10 independent shopping-list items.                |
| `get_product`           | `GET /agent/v1/products/:product` | Read details, variants, source ingredients, and provenance. |

Both adapters call the same business functions. Prices use integer SGD cents per sales package. Unit prices use cents per 100 ml, 100 g, or compatible pieces. Unknown facts remain unknown. No tool reserves stock, creates an order, or takes payment.

```json
{
  "q": "shampoo",
  "in_stock": true,
  "max_price": 1600,
  "max_delivery_days": 4,
  "sort": "unit_price",
  "unit_basis": "ml"
}
```

Keyword search uses weighted FTS5, word prefixes, explicit aliases, and a reported any-term fallback. Hard filters remain active. Sorting supports relevance, package price, and comparable unit price. Pagination returns `next_page` for an unchanged dataset version. See the [tool reference](./docs/tools.md).

D1 orders and pages search results before returning rows to the Worker. Each candidate query returns at most `limit + 1` rows. Exact unit-price keys are prepared during seeding. Run `pnpm db:setup` after schema upgrades. Database scans and deep offsets can still cost more than one page; local scale evidence is not a production load guarantee.

## Connect a client

In another terminal:

```sh
pnpm inspect --cli http://127.0.0.1:8787/mcp --method tools/list --quiet
```

The result lists the three tools above. See [client instructions](./docs/clients.md) for Inspector calls and an isolated Codex process that preserves normal MCP configuration.

## Verification

```sh
pnpm check
pnpm build
```

`check` runs format, lint, generated Worker types, TypeScript, real local D1 and HTTP tests, and deterministic evaluation-scorer tests. `build` bundles the Worker with Wrangler dry-run. CI runs frozen installation, checks, and build on pushes to `main`.

Agent evaluation defines twelve natural-language tasks with three attempts each. It uses real isolated Codex processes and the local MCP HTTP endpoint. It checks IDs, prices, package quantities, constraints, unknown facts, shopping-list mapping, and untrusted product text. It records calls and scores observable outcomes. See [evaluation instructions](./evals/README.md) and [Spec 02 status](./specs/02-product-catalog/status.md) for actual execution results.

## Project structure

```text
src/catalog/    Contracts, normalization, shared D1 services, REST, execution logs
src/mcp/        Three SDK-registered tools
src/index.ts    HTTP routes, local boundary, request records
data/           Source subset, reviewed classification, simulated offers
migrations/     Ordered D1 SQL migrations
scripts/        Import, seed, and isolated evaluation execution
tests/          Real D1, REST, MCP HTTP, and protocol tests
evals/          Fixed tasks, synthetic fixtures, answer schema, scorer
docs/           Tool and client instructions
specs/          English requirements, design, status, and evidence
.github/        Main-branch CI
```

## Local HTTP boundary

Host and Origin checks allow `localhost`, `127.0.0.1`, and `[::1]`. CLI clients can omit Origin. These checks do not provide user authentication. This specification delivers a local server. Public deployment belongs to a later specification.

Request and operation logs share IDs. Logs include duration, outcome, count, and dataset version. They omit raw queries, bodies, credentials, and full outputs. MCP HTTP 200 can contain a tool failure. The application stores no MCP session state.

## Delivery

Major changes start with numbered English [specifications](./specs/README.md). Approved changes use direct Conventional Commits to `main`. SDD defines scope, TDD verifies deterministic behavior, and EDD verifies external-agent use.
