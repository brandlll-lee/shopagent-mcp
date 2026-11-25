# Catalogue data

Contains data from [Open Beauty Facts](https://world.openbeautyfacts.org/), available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1.0/).

The source subset, reviewed classifications, simulated offers, and adapted seed database in this directory are offered under ODbL 1.0. Individual source contents use the [Database Contents License 1.0](https://opendatacommons.org/licenses/dbcl/1.0/). These data terms are distinct from application code. No product images are distributed.

## Files

- `beauty-source.json`: thirty original source records, export URL, download date, full-export SHA-256, and raw source values.
- `review.json`: explicit category evidence and reviewed purpose mapping. Each barcode currently has its own product and purchasable variant. There is no inferred family grouping.
- `offers.json`: simulated SGD prices in cents, stock in sales packages, and delivery in working days. These are not merchant quotes or live inventory.

Source product pages are provenance links. They are not checkout links. Community data can be incomplete, outdated, or incorrect. Ingredient text is preserved as reported. Missing text is unknown and does not establish that a product is free of an ingredient. Purpose tags describe product categories; they do not establish efficacy or safety.

## Reproduce the import

Python 3.11+ is needed only for source import and agent evaluation. Runtime and deterministic TypeScript tests use Node.js and the checked-in subset.

```sh
python scripts/import-beauty.py .local/beauty.csv.gz
pnpm db:setup
```

The importer downloads the official gzip export if the file is absent. It reads the tab-separated file row by row and selects the exact reviewed barcodes. It rejects missing records and category conflicts. A newer export changes the snapshot and evaluation baseline. Keep the checked-in subset for reproducible tests.

The normalized manifest is returned in each tool result as `terms`. Money uses integer SGD cents. Quantities use ml, g, or pieces where explicit. Unknown quantities remain null. Unit-price display uses nearest-integer cent rounding; ranking compares the unrounded ratios. Piece comparison requires a compatible category.

## Local database commands

```sh
pnpm db:migrate
pnpm db:seed
```

`db:seed` replaces this local demo catalogue with the fixed dataset. It does not duplicate records. It is intended for this read-only catalogue specification. Wrangler persists local D1 data under `.wrangler/` across normal restarts. Cloudflare credentials are not required.

`pnpm eval:prepare` loads the same thirty source records plus two clearly labelled synthetic fixtures from `evals/fixtures.json`. Their `source_type` is `synthetic_fixture`. Use them only for evaluation. Run `pnpm db:seed` to restore the thirty-record demo catalogue.
