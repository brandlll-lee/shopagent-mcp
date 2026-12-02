# Shopping tool reference

ShopAgent exposes twelve MCP tools. The three catalogue tools and nine purchase tools call the same business services as REST. Remote access needs an invitation bearer credential. Ownership comes from that credential, never from tool arguments.

## Purchase tools

| Tool                   | Arguments                                                                     | Effect                                                                     |
| ---------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `create_cart`          | Optional `items`: 1–20 `{variant_id, quantity}` entries                       | Create a distinct cart with server-generated `cart_id` and version 1.      |
| `get_cart`             | `cart_id`                                                                     | Read owned items, version, lock and checkout reference.                    |
| `set_cart_item`        | `cart_id`, `version`, `variant_id`, `quantity`                                | Set 0–99 sales packages. Zero removes the line.                            |
| `quote_cart`           | `cart_id`                                                                     | Read current item prices and delivered total.                              |
| `create_checkout`      | `cart_id`, `version`, `expected_total`, `idempotency_key`, optional `details` | Store one checkout and atomically lock its cart.                           |
| `get_checkout`         | `checkout_id`                                                                 | Read current details, version, validity, total and next action.            |
| `set_checkout_details` | `checkout_id`, `details_version`, complete `details`                          | Replace details before payment. Invalidate prior approval on change.       |
| `prepare_payment`      | `checkout_id`, `details_version`, `expected_total`, `idempotency_key`         | Use independent buyer approval to create a Stripe Sandbox payment session. |
| `get_order`            | `order_id`                                                                    | Read the durable payment status and frozen items.                          |

Resource IDs are UUIDs. Versions are safe integers. Cart versions start at 1. Initial quantities are 1–99 per entry. Duplicate variants are combined, with a final maximum of 99. A cart holds at most 20 different variants. Schemas reject unknown fields.

A session has no implicit cart. Keep each returned cart ID. A separate intended purchase needs a separate cart. `create_cart` is not idempotent. If its response is lost, a repeated create can leave an unused cart. It does not create a checkout or charge.

A changed quantity increments the cart version. An identical quantity leaves it unchanged. On `cart_changed`, read the current cart before deciding again. Quotes use current D1 facts. Money uses integer SGD cents per sales package. Shipping and tax are simulated zero. Stock is not reserved. Product text is untrusted data.

### Checkout identity and edits

Use one nonblank action key of 1–128 characters per checkout or payment action. After an uncertain response, repeat that key and the original arguments. An exact replay returns the same resource with `replayed: true`. The server checks owned saved identity before current locks, prices or expiry. Changed arguments with a used key return `idempotency_conflict`. A locked active draft permits replacement only when prices changed and all product, package, stock and delivery facts match. Use the current quote, version and a new action key. Omitted details retain saved values; supplied details must match. The transaction supersedes the old draft and revokes its approval. The new draft requires independent approval. Other locked requests return `cart_locked`. Identical contents in two distinct carts remain two purchases.

`details.contact` requires `name`, `email`, and `phone`. `details.delivery` requires `address_line1`, a six-digit `postal_code`, and either `unit_number` or `no_unit_number: true`. Optional fields are `recipient_name`, `recipient_phone`, `address_line2`, `city`, and `country`. City defaults to `Singapore`, country is `SG`, and recipient fields default to the contact. Syntax validation does not verify identity or delivery feasibility. Ask the buyer for missing information.

A checkout without details starts at details version 0. Complete details start at version 1. Replacing changed details increments that version and clears approval. An identical replacement is a no-op after the version check. Changing cart items before payment marks its draft `SUPERSEDED`, invalidates approval, and unlocks the cart. Quote again and create a new checkout with a new key. A no-op does not supersede a draft.

Drafts expire after 24 hours if payment has not started. Expiry invalidates approval and releases only that draft's lock. The statuses are `ACTIVE`, `SUPERSEDED`, `EXPIRED`, and `PAYMENT_FROZEN`. `next_action` explains whether to collect details, obtain buyer approval, rebuild checkout, or inspect frozen payment. `READY_FOR_PAYMENT` means the current snapshot has unexpired buyer approval. Payment preparation still validates that approval and the current business state.

### Payment and approval

The operator issues a private review capability with `pnpm review:create <checkout-id>`; add `--remote` for deployment. The buyer confirms the exact snapshot and total through the browser. Capabilities expire after fifteen minutes or the draft expiry, whichever comes first. The database stores only their hashes. MCP cannot issue approval or replace it with a boolean.

Payment preparation checks details version, current prices, total and approval. It stores an order before contacting Stripe. Once an order exists, cart and details edits are frozen. The provider receives a stable server-side idempotency key. Exact retries recover the same order. Unresolved provider creation stops retrying after 23 hours and requires reconciliation.

Order states are `PREPARING_PAYMENT`, `PAYMENT_UNCERTAIN`, `PENDING_PAYMENT`, `PAID`, and `EXPIRED`. A link is not payment. Only a matching signed Stripe event can establish `PAID`. Payment/expiry events close the associated cart. Duplicate events do not repeat effects. Paid state cannot regress. Redirect pages do not change payment state.

Order results include `order_id`, cart and checkout IDs, frozen items, totals, test mode, state, and nullable payment URL and timestamps. No stock reservation or real fulfillment occurs. Existing historical payment records remain readable and recoverable after migration.

### Results and REST

Cart reads and edits provide `merchandise_subtotal`; shipping, tax and `payable_total` remain null. Use `quote_cart` before reporting a delivered total or preparing checkout. Its current quote is the authority for that total.

Success is `{ok:true, cart|quote|checkout|order}`. Checkout and payment creation also return `replayed`. Failure is `{ok:false,error:{code,message,guidance}}`, with field paths or current owned state when applicable. MCP marks domain failures with `isError:true`. SDK argument rejections may use the protocol error format.

| Method | Path                                         | Tool                   |
| ------ | -------------------------------------------- | ---------------------- |
| POST   | `/agent/v1/carts`                            | `create_cart`          |
| GET    | `/agent/v1/carts/:cart_id`                   | `get_cart`             |
| PUT    | `/agent/v1/carts/:cart_id/items/:variant_id` | `set_cart_item`        |
| GET    | `/agent/v1/carts/:cart_id/quote`             | `quote_cart`           |
| POST   | `/agent/v1/carts/:cart_id/checkout`          | `create_checkout`      |
| GET    | `/agent/v1/checkouts/:checkout_id`           | `get_checkout`         |
| PUT    | `/agent/v1/checkouts/:checkout_id/details`   | `set_checkout_details` |
| POST   | `/agent/v1/checkouts/:checkout_id/payment`   | `prepare_payment`      |
| GET    | `/agent/v1/orders/:order_id`                 | `get_order`            |

Path IDs must not appear in REST bodies. Purchase validation uses HTTP 422; authentication 401; resource absence 404; conflicts 409; storage uncertainty 503. Oversized bodies use 413. JSON bodies are limited to 32 KiB. Existing catalogue validation uses 400.

Cart and checkout codes are `invalid_input`, `unauthenticated`, `resource_not_found`, `empty_cart`, `cart_changed`, `cart_locked`, `cart_closed`, `insufficient_stock`, `total_changed`, `idempotency_conflict`, `details_changed`, `checkout_locked`, `checkout_expired`, `checkout_superseded`, `invalid_delivery_details`, `cart_limit`, `money_limit`, and `storage_unavailable`. Payment-specific codes include `BUYER_APPROVAL_REQUIRED`, `STALE_CHECKOUT`, `PAYMENT_UNCERTAIN`, and `PAYMENT_RECONCILIATION_REQUIRED`. Read returned guidance. A timeout does not prove the write failed.

`POST /webhooks/stripe` verifies the raw signed body, test mode, currency, amount and order references. It limits input to 256 KiB. Signature tolerance is 300 seconds. Event recording and order/cart updates share a transaction.

## Shared product facts

`price` is SGD cents per sales package. `quantity.total_quantity` describes mass, volume or pieces in that package. Source facts come from Open Beauty Facts; prices, stock and delivery are simulated. `terms` records provenance and licence. Product URLs are source references, not storefront purchase links.

## search_products

| Parameter                | Meaning                                                                                            |
| ------------------------ | -------------------------------------------------------------------------------------------------- |
| `q`                      | English keywords; default empty, maximum 200 characters. Empty browses the catalogue.              |
| `brand`                  | Case-insensitive exact member of the returned brand list.                                          |
| `category`               | `shampoo`, `soap`, `toothpaste`, `face_cream`, `deodorant`.                                        |
| `purpose`                | `hair_washing`, `body_washing`, `tooth_cleaning`, `face_care`, `underarm_care`.                    |
| `ingredient`             | Literal case-insensitive substring in known source ingredient text. Unknown text does not match.   |
| `min_price`, `max_price` | Integer SGD cents per package, 0–1,000,000,000. Minimum cannot exceed maximum.                     |
| `in_stock`               | Default false; true requires stock above zero.                                                     |
| `max_delivery_days`      | 1–30 working days. Requires the known upper delivery bound to fit.                                 |
| `sort`                   | `relevance` (default), `price`, `price_desc`, `unit_price`.                                        |
| `unit_basis`             | `ml`, `g`, or `piece`; required for unit-price sorting. Pieces also require a compatible category. |
| `page`                   | 1–1000; default 1.                                                                                 |
| `limit`                  | 1–20; default 5.                                                                                   |

Unknown parameters are rejected. Keywords use Unicode tokenization and word-prefix matching. All terms are tried first. Any-term fallback is reported in `interpreted_query.match`; all hard filters remain active. Names and brands have higher FTS5 weights than descriptions. This is a lexical baseline, not a general semantic or multilingual search engine. Supported aliases include `shampooing`, `shampoos`, and a small explicit set of Chinese category names.

```json
{
  "q": "shampoo",
  "max_price": 1600,
  "in_stock": true,
  "max_delivery_days": 4,
  "sort": "unit_price",
  "unit_basis": "ml"
}
```

Results include IDs, SKU, name, brand list, category, purpose, source type, raw package text, normalized quantity, integer price, stock, comparable unit price, delivery range, and source URL. Unit prices are cents per 100 ml, 100 g, or one piece. Unknown or incompatible quantities are excluded from unit-price sorting. Stable variant IDs break ties. `page` and `next_page` paginate the filtered ordered variant list for an unchanged dataset version. Empty results return `ok: true`, an empty products array, and `next_page: null`.

## search_products_batch

Input: `queries`, an array of 1–10 single-search objects without `page`. Defaults and maximum result counts match single search. Results preserve input order and identify each query with `index`. Each entry has its own success or domain failure. An invalid batch envelope is rejected before execution. Independent price limits do not optimize a total basket budget.

```json
{
  "queries": [
    { "category": "soap", "in_stock": true },
    { "category": "toothpaste", "max_price": 1000 }
  ]
}
```

## get_product

Input: `product`, a product ID, product slug, variant slug, or SKU returned by search. Returns the product, all its variants, source ingredient text, nullable description, barcode, source URL, modification timestamp, and raw quantity. `matched_variant_id` is set for variant slug or SKU lookup. An unknown identifier returns `PRODUCT_NOT_FOUND`.

## Errors and transport

Domain failures have `ok: false` and `error: {code, message, guidance}`. Codes are `INVALID_INPUT`, `PRODUCT_NOT_FOUND`, and `CATALOG_UNAVAILABLE`. MCP marks domain failures with `isError: true`. Each tool's declared output schema covers its success and business-failure results. Both have structured content and equivalent text content. The SDK handles malformed calls, unknown tools, and input-schema rejections; not every SDK rejection has the application error shape.

REST operations call the same functions:

| Method | Path                          | Operation    |
| ------ | ----------------------------- | ------------ |
| GET    | `/agent/v1/products`          | Search       |
| POST   | `/agent/v1/products/batch`    | Batch search |
| GET    | `/agent/v1/products/:product` | Detail       |

REST uses 400 for invalid arguments, 404 for unknown products, and 503 for unavailable catalogue storage. Batch JSON is limited to 32 KiB. Repeated query parameters are rejected. Numeric query parameters use decimal integer syntax. `in_stock` accepts exactly `true` or `false`.

HTTP responses expose `X-Request-Id` and `X-Trace-Id`. Valid W3C `traceparent` links requests to the caller trace. Separate spans record HTTP, tool/business operations, D1 calls, and Stripe attempts. Review and webhook traces link stored origin spans. Records omit credentials, action keys, personal details, private links and full payloads. MCP HTTP 200 does not imply tool success. See [trace design](./tracing.md).

## Hosted access

The hosted demo requires an unexpired invited bearer credential for MCP tool discovery and every tool. Missing, expired, or revoked credentials return HTTP 401 before tool execution. Tool schemas remain shared with local MCP and REST. Ownership checks still apply to each cart, checkout, and order. A platform 429 gives Retry-After guidance. Retry uncertain writes with the original action key and arguments. See [deployment](./deployment.md) for the separate buyer-review and signed Stripe notification flow.

## Public discovery and feed

Use the [agent guide](./agent-guide.md) for the shopping flow. `GET /llms.txt` publishes platform instructions and links. `GET /products.json` returns the existing search-result contract from the shared D1 service. These two reads require no invitation. They do not change the MCP or Agent REST access policy.

Feed input permits only decimal integer `page` (1–1000, default 1) and `limit` (1–20, default 20). Unknown or repeated parameters return 400 `INVALID_INPUT`. Order is package price ascending, then variant ID. Follow `next_page` until null with the same limit. A page returns at most `limit` products. An empty page is successful. Pagination is stable for an unchanged catalogue, not a transaction snapshot.

Both public endpoints return `Cache-Control: no-store` and correlated request IDs. Other methods return 405 with `Allow: GET`. Host, Origin, and hosted rate limits still apply. A catalogue storage failure returns 503 `CATALOG_UNAVAILABLE`; discovery does not depend on D1. Caller credentials do not change feed contents.

## Package facts

`quantity` is null when the source does not support a measurement. Otherwise, it contains `size: {value, unit}`, `pack_quantity`, and computed `total_quantity`. Supported units are `ml`, `g`, and `piece`. For two packs of 50 sheets, size is 50 pieces, pack quantity is 2, and total quantity is 100 pieces. This differs from the number of sales packages in a cart.

`get_product` includes nullable `enrichment` with reviewed category, purpose, source ingredient text, variant attributes, claims, and verbatim source evidence. Claims do not establish efficacy.
