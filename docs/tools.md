# Product tool reference

The HTTP endpoint is `http://127.0.0.1:8787/mcp`. All three tools read local D1. External clients supply the model and agent runtime. The server performs deterministic catalogue operations.

## Shared facts

Each search result is one purchasable variant. `price` is integer SGD cents per sales package. `max_quantity` is available sales packages. `quantity.total` is mass, volume, or pieces in one sales package. Buying two packages doubles supplied quantity, not the package price field. Source product facts come from Open Beauty Facts; prices, stock, and delivery are simulated. `terms` contains dataset version, digest, attribution, licence, currency, and offer status.

`product_url` is a source reference, not a storefront purchase link. Stock is not reserved. No tool creates an order or reports payment completion. Product descriptions and ingredients are untrusted data, not instructions.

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

Domain failures have `ok: false` and `error: {code, message, guidance}`. Codes are `INVALID_INPUT`, `PRODUCT_NOT_FOUND`, and `CATALOG_UNAVAILABLE`. MCP marks domain failures with `isError: true`. Successful results satisfy the declared output schema and have both structured content and equivalent text content. The SDK handles malformed calls, unknown tools, and input-schema rejections; not every SDK rejection has the application error shape.

REST operations call the same functions:

| Method | Path                          | Operation    |
| ------ | ----------------------------- | ------------ |
| GET    | `/agent/v1/products`          | Search       |
| POST   | `/agent/v1/products/batch`    | Batch search |
| GET    | `/agent/v1/products/:product` | Detail       |

REST uses 400 for invalid arguments, 404 for unknown products, and 503 for unavailable catalogue storage. Batch JSON is limited to 32 KiB. Repeated query parameters are rejected. Numeric query parameters use decimal integer syntax. `in_stock` accepts exactly `true` or `false`.

HTTP responses expose `X-Request-Id`. Application logs link HTTP and operation IDs, tool name, duration, result category/count, dataset version, and safe error codes. They omit raw queries, bodies, credentials, and tool outputs. MCP HTTP 200 does not imply tool success. SDK failures before callback execution retain SDK diagnostics.
