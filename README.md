# ShopAgent MCP

Website: https://shopagent-mcp-demo.xlee33333.workers.dev/

Documentation: [English](https://shopagent-mcp-demo.xlee33333.workers.dev/docs/) · [简体中文](https://shopagent-mcp-demo.xlee33333.workers.dev/zh-cn/docs/)

[简体中文](./README.zh-CN.md)

An MCP server for product search, session-owned carts, checkout proposals, and verified Stripe Sandbox payments. Codex or another MCP client provides the agent runtime. MCP and REST share business services, D1 storage, and correlated execution logs.

## Hosted demo

The invited demo is at **https://shopagent-mcp-demo.xlee33333.workers.dev/mcp**. Ask the operator for a private 24-hour bearer credential. MCP tool discovery and business calls require it. Configure it through your client's private header or environment setting. The demo uses manual bearer configuration. It does not implement MCP OAuth. Health is public at `/health`.

Public [discovery instructions](https://shopagent-mcp-demo.xlee33333.workers.dev/llms.txt) link to the [agent guide](./docs/agent-guide.md) and the [product feed](https://shopagent-mcp-demo.xlee33333.workers.dev/products.json). Feed reads need no invitation. The feed uses the same D1 facts as MCP. Follow `next_page` to read all 100 variants. Prices, stock, and delivery are simulated. Read current tool facts before checkout.

Local setup remains available below. See [deployment and recovery](./docs/deployment.md) for separate cloud D1, invitation revocation, Stripe Sandbox setup, CI deployment, and remote evaluation. Offers are simulated. Payments use Sandbox only.

## Catalogue

One hundred real records come from Open Beauty Facts. The catalogue has 100 products and 100 variants across shampoo, soap, toothpaste, face cream, and deodorant. Source names, brands, quantities, ingredients, and provenance are preserved. Prices, inventory, and delivery are **simulated**. Source links are references, not checkout links.

Contains data from [Open Beauty Facts](https://world.openbeautyfacts.org/), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1.0/). See [data provenance and licensing](./data/README.md). Offline extraction uses DeepSeek Flash and recorded review. Search reads the reviewed D1 facts. See the [extraction and review workflow](./docs/product-extraction.md).

## Quick start

Requirements: Node.js **22.23.4**, pnpm **10.20.0**, and Python **3.11+** for evaluation checks and optional source import. Local development and deterministic checks need no Cloudflare account or API credentials.

Actual hosted test payments additionally require Stripe Sandbox credentials. Catalogue and deterministic tests run independently of those credentials.

```sh
pnpm install --frozen-lockfile
pnpm db:setup
pnpm dev
```

The MCP endpoint is **http://127.0.0.1:8787/mcp**. Wrangler listens on loopback. Local D1 persists under `.wrangler/` across normal restarts. `db:setup` creates tables and installs the fixed demo catalogue. Repeating it does not duplicate records.

## Tools and REST

| MCP tool                | REST operation                                   | Purpose                                                     |
| ----------------------- | ------------------------------------------------ | ----------------------------------------------------------- |
| `search_products`       | `GET /agent/v1/products`                         | Filter, rank, and page purchasable variants.                |
| `search_products_batch` | `POST /agent/v1/products/batch`                  | Search 1–10 independent shopping-list items.                |
| `get_product`           | `GET /agent/v1/products/:product`                | Read details, variants, source ingredients, and provenance. |
| `create_cart`           | `POST /agent/v1/carts`                           | Create an independent purchase cart.                        |
| `get_cart`              | `GET /agent/v1/carts/:cart_id`                   | Read the session cart.                                      |
| `set_cart_item`         | `PUT /agent/v1/carts/:cart_id/items/:variant_id` | Set an absolute package quantity with a version check.      |
| `quote_cart`            | `GET /agent/v1/carts/:cart_id/quote`             | Read the delivered total.                                   |
| `create_checkout`       | `POST /agent/v1/carts/:cart_id/checkout`         | Store an idempotent proposal awaiting confirmation.         |
| `get_checkout`          | `GET /agent/v1/checkouts/:checkout_id`           | Read an owned proposal and its validity.                    |
| `set_checkout_details`  | `PUT /agent/v1/checkouts/:checkout_id/details`   | Revise delivery details before payment.                     |
| `prepare_payment`       | `POST /agent/v1/checkouts/:checkout_id/payment`  | Create or recover an approved test payment session.         |
| `get_order`             | `GET /agent/v1/orders/:order_id`                 | Read the owned order and verified payment state.            |

Both adapters call the same business functions. Prices use integer SGD cents per sales package. Unit prices use cents per 100 ml, 100 g, or compatible pieces. Unknown facts remain unknown. Stock is never reserved. Payment preparation creates a test order and a hosted test link. Only a matching signed webhook can mark it paid.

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

The result lists twelve tools. Catalogue reads work without a session. Cart, checkout, and order operations require a provisioned bearer credential. See [client instructions](./docs/clients.md) for Inspector calls and isolated Codex settings that preserve normal configuration.

## Cart and checkout

After `pnpm db:setup`, run `pnpm session:create`. It prints a local session ID, bearer token, and 24-hour expiry once. Keep the token private. Pass it as `Authorization: Bearer ...` to REST or through the MCP client's environment-backed header. D1 stores its digest. A session can own several independent carts. Call `create_cart` and retain its returned ID. These local credentials do not verify a person's identity.

Read the cart version before a write. `set_cart_item` assigns the package quantity. It never adds a delta. Cart changes compare the expected version atomically. On conflict, read current state.

`create_checkout` takes cart ID, version, quoted total, optional delivery details, and an action-specific idempotency key. Retry identical arguments with the same key after uncertain completion. A completed replay returns the same proposal ID even if the cart has since changed. A key with different arguments returns a conflict. Database uniqueness prevents concurrent duplicate proposals.

An active draft whose only change is price can be replaced on the same cart with its current quote and a new key. Products, package counts, stock and delivery must match. Saved buyer details are retained; supplied details must match. The old approval is revoked. Present the new checkout and obtain independent buyer approval before payment.

The backend calculates line totals and the **merchandise subtotal** in integer SGD cents. Cart shipping, tax, and final payable total stay null. A draft is `ACTIVE`; changes can make it stale, superseded or expired. Payment preparation freezes its cart and details. New supported Singapore proposals have a separate `payment_quote`: simulated zero shipping and tax under a versioned demo policy. Its payable total is explicit. Old snapshots keep their content. All offers remain simulated.

## Test payment flow

Configure test secrets in ignored `.dev.vars`. Forward signed Stripe CLI events to `/webhooks/stripe`. See the [complete local setup](./docs/clients.md#stripe-sandbox). Actual test payments require a Stripe Sandbox account. Deterministic tests use controlled provider fixtures.

Create a checkout, then run `pnpm review:create <checkout-id>` in a trusted local terminal. Open its private link in the buyer browser. Review the items, address, digest, simulated charges, and total. Click confirm. The fifteen-minute capability is separate from agent tools. It is independent buyer approval. It does not verify buyer identity.

The agent calls `prepare_payment` with checkout ID, details version, expected total, and one action key. It receives `PENDING_PAYMENT` and a hosted Sandbox link. Complete that link with an official Stripe test card. A matching signed webhook sets `PAID`; `get_order` reads the durable result. A link or return redirect never proves payment.

Retry uncertain preparation with identical arguments and key. The order is stored before Stripe. Database uniqueness and a stable provider key recover one action. After 23 hours, unresolved attempts require reconciliation. Expired sessions need a fresh checkout and approval. Live keys are rejected. This demo does not reserve stock, fulfill shipments, calculate real tax, or move real money.

`pnpm test:scale` checks isolated 300/30,000-variant fixtures and saves measurements under ignored `.local/spec03/`. These fixtures never target the normal database.

## Verification

Spec08 adds 24 development and 12 reserved lifecycle trials. Each trial uses isolated OpenCode with the existing `openai/gpt-6.1-terra` provider. The grader checks durable state and trace completeness separately. See [lifecycle evaluation](./evals/README.md#purchase-lifecycle-evaluation) and [trace design](./docs/tracing.md). Results are recorded in [Spec08 status](./specs/08-purchase-lifecycle/status.md).

```sh
pnpm check
pnpm build
```

`check` runs format, lint, generated Worker types, TypeScript, real local D1 and HTTP tests, and deterministic evaluation-scorer tests. `build` bundles the Worker with Wrangler dry-run. CI runs frozen installation, checks, and build on pushes to `main`. A dependent job deploys the demo and checks its live health and access boundary.

Agent evaluation retains twelve catalogue tasks with three attempts each. Eight checkout tasks add twenty-four attempts with final database checks. Run `pnpm eval:prepare`, start the Worker, then run `pnpm eval` and `pnpm eval:checkout`. Run `pnpm db:seed` afterward to restore the normal catalogue. See [Spec 03 status](./specs/03-catalog-query-and-checkout/status.md) for the cart and checkout baseline. The runners use isolated Codex or OpenCode processes and the local MCP HTTP endpoint. It checks IDs, prices, package quantities, constraints, unknown facts, shopping-list mapping, and untrusted product text. It records calls and scores observable outcomes. See [evaluation instructions](./evals/README.md) and [Spec 02 status](./specs/02-product-catalog/status.md) for actual execution results.

Payment EDD adds six fixed tasks with three attempts each. It checks independent approval, stale quotes, uncertain-result replay, ownership, and verified paid state. See [evaluation setup](./evals/README.md#payment-evaluation) and [Spec 04 results](./specs/04-orders-and-test-payments/status.md).

Discovery EDD adds two tasks with three attempts each. It records actual public HTTP reads and direct authenticated catalogue MCP calls. See [discovery evaluation](./evals/README.md#discovery-evaluation).

## Project structure

```text
src/catalog/    Contracts, normalization, shared D1 services, REST, execution logs
src/cart/       Session context, versioned carts, durable proposals, and replay
src/http/       Shared bounded JSON-body reader
src/telemetry/  W3C context, safe spans, and timed D1 operations
src/payment/    Buyer review, durable orders, Stripe sessions, signed webhooks
src/mcp/        Twelve SDK-registered tools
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

Host and Origin checks allow `localhost`, `127.0.0.1`, and `[::1]`. CLI clients can omit Origin. These checks do not provide user authentication. The hosted demo accepts its configured HTTPS authority and Origin. It requires an invited bearer credential for MCP and Agent REST.

HTTP requests and business calls share request IDs. W3C trace context connects client attempts, Worker requests, business operations, D1 queries, and Stripe requests. Later buyer-review and payment-event traces link to the originating operation. Logs omit raw queries, bodies, credentials, and full outputs. MCP HTTP 200 can contain a tool failure. See [trace coverage](./docs/tracing.md). The application stores no MCP session state.

## Delivery

Major changes start with numbered English [specifications](./specs/README.md). Approved changes use direct Conventional Commits to `main`. SDD defines scope, TDD verifies deterministic behavior, and EDD verifies external-agent use.

Goal-based shopping evaluation and guided regression are documented in [evals/README.md](./evals/README.md). Spec 07 records the actual client, complete input, task outcomes, safety findings, and reserved-set limits.

The Spec 07 Terra baseline is **41/42 development** and **18/18 reserved**, with zero invalid executions and one product-fact safety failure. See [the measured evidence](./specs/07-real-world-agent-evaluations/evidence.md). This is a fixed demo baseline, not production reliability.

The [Spec 08 implementation](./specs/08-purchase-lifecycle/spec.md) adds independent carts, checkout idempotency, cart locks, delivery revisions, and correlated traces. See its [delivery status](./specs/08-purchase-lifecycle/status.md) for current acceptance results.

Spec08 lifecycle acceptance passed **24/24 development** and **12/12 reserved** trials, including trace checks. The same author prepared both sets, and reserved cases were inspected while fixing the evaluation harness. See [evidence and limits](./specs/08-purchase-lifecycle/evidence.md).

## Shopping CLI

Run `pnpm cli --help` for the REST-backed shopping commands. The CLI supports the same twelve business operations as MCP. Set `SHOPAGENT_SESSION_TOKEN` privately. See [installation, commands and recovery](docs/cli.md). `pnpm test:cli` checks CLI boundaries; `pnpm test:cli-package` verifies an isolated packed installation.
