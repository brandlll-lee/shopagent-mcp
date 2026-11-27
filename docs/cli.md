# Shopping CLI

The CLI calls the existing ShopAgent REST API. MCP and CLI use the same backend rules. Prices, stock and delivery are simulated. Payments use Stripe Sandbox.

## Run from this repository

Use the Node version in `.node-version`. Install dependencies with `pnpm install --frozen-lockfile`.

```sh
pnpm cli --help
pnpm cli tools
```

`tools` lists the installed CLI's twelve supported operations. It does not query a live tool manifest. Help, version and this list work without credentials.

## Install the local package

```sh
cd cli
npm pack --pack-destination ../.local
npm install --prefix ../.local/cli-install ../.local/shopagent-cli-0.9.0.tgz
```

Run `../.local/cli-install/node_modules/.bin/shopagent --help` on macOS/Linux, or `..\.local\cli-install\node_modules\.bin\shopagent.cmd --help` on Windows. Keep the generated archive outside commits. The package is private; it has no runtime dependencies. `pnpm test:cli-package` packs and installs in an isolated temporary directory and checks an actual HTTP request.

## Set access

Ask the maintainer for a current private invitation. In a trusted operator terminal, `pnpm session:create` issues local access; `pnpm session:create --remote` issues hosted access. Invitations expire after 24 hours. Never send a credential to an Agent or paste it into a command argument.

Set `SHOPAGENT_SESSION_TOKEN` privately in the current environment. Set `SHOPAGENT_API_URL=http://127.0.0.1:8787` for local use. Otherwise the CLI uses `https://shopagent-mcp-demo.xlee33333.workers.dev`. `--url` overrides the origin for one command; only select a server you trust.

Credentials go in the Authorization header. The CLI does not save them. Command output can include buyer details and payment links. Keep saved output private.

## Search and select

```sh
pnpm cli search shampoo --max-price 1500 --in-stock true --max-delivery-days 4
pnpm cli search shampoo --sort unit_price --unit-basis ml
pnpm cli product OBF-0603084459384
pnpm cli search-batch --file .local/queries.json
```

Search accepts brand, category, purpose, ingredient, min/max price, stock, maximum delivery days, sort, unit basis, page and limit. Money uses integer SGD cents. A package's content and the number of packages to buy are separate quantities. Copy IDs from actual results.

`queries.json` contains a `queries` array of search input objects. JSON commands accept exactly one of `--file PATH`, `--json JSON_OBJECT`, or `--stdin`. The input limit is 32 KiB. Files are convenient for PowerShell because shell quoting can change inline JSON.

## Cart and checkout

```sh
pnpm cli cart create --file .local/cart.json
pnpm cli cart get CART_ID
pnpm cli cart set CART_ID VARIANT_ID 2 --version 1
pnpm cli cart quote CART_ID
pnpm cli checkout CART_ID --file .local/checkout.json
pnpm cli checkout get CHECKOUT_ID
pnpm cli checkout details CHECKOUT_ID --file .local/details.json
```

Uppercase identifiers are placeholders. Replace them with returned values. A cart input is `{"items":[{"variant_id":"RETURNED_VARIANT_ID","quantity":2}]}`. Omit the input to create an empty cart. Quantity is absolute; zero removes a line. Use the current returned cart version.

Cart reads and edits return `merchandise_subtotal`. Shipping and tax are not quoted there, and `payable_total` is null. Run `cart quote` before reporting a delivered total. Use its returned total for checkout.

A checkout input has `version`, `expected_total`, `idempotency_key`, and optional complete `details`. Details contain `contact` and Singapore `delivery` fields. A details update has `details_version` and `details`. Exact fields are in [the tool guide](./tools.md). A checkout locks its cart. Creating another purchase requires an independent cart.

## Approval and test payment

The buyer must review the actual quote through an operator-issued private review page. See [client instructions](./clients.md#stripe-sandbox). CLI input cannot replace this approval.

After approval, `payment.json` contains the current `details_version`, `expected_total`, and a stable `idempotency_key`.

```sh
pnpm cli checkout payment CHECKOUT_ID --file .local/payment.json
pnpm cli order ORDER_ID
```

The result is a pending test payment, not a completed purchase. Only a signed payment notification can establish `PAID`. The CLI does not open a browser, enter card details or submit payment.

## Errors and retry

Success writes one JSON document to stdout. Failure writes structured JSON to stderr and exits with code 1. Backend codes and guidance are preserved. A network failure returns `transport_uncertain`: the server may have committed the operation. Retry the exact checkout input and key, or query the linked checkout. Do not change the key merely because a response was lost.

`create_cart` is not idempotent. Repeating it can create another cart. A version conflict requires reading current state before deciding the next action. The CLI never changes a version, supplies an action key or retries a write automatically.

For direct operation input, use `pnpm cli call OPERATION --file .local/input.json`. This accepts the same twelve operation names as MCP and uses the same CLI route map.

## Verification

`pnpm test:cli` checks command and transport boundaries. `pnpm test:cli-package` checks isolated installation. `pnpm eval:cli` runs actual Agents through both interfaces; see [evaluation instructions](../evals/README.md). Model evaluations run separately from CI. CI runs deterministic checks and packaging.
