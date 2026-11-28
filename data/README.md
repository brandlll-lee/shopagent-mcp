# Catalogue data

Contains data from [Open Beauty Facts](https://world.openbeautyfacts.org/), available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1.0/).

The source subset, reviewed records, simulated offers, and adapted database are offered under ODbL 1.0. Individual source contents use the [Database Contents License 1.0](https://opendatacommons.org/licenses/dbcl/1.0/). Application code has separate terms. No product images are distributed.

## Files

- `extraction-source.json`: 100 fixed source records, export digest, selection method, and development or holdout membership.
- `catalog-release.json`: 100 approved publication decisions, source and candidate hashes, reviewer names, and review methods.
- `beauty-source.json`: the original 30 records retained for source continuity and parser comparison.
- `review.json`: source category tags for the original records.
- `offers.json`: simulated prices, stock, and delivery conditions for the original 30 variants.

The release contains 100 products and 100 purchasable variants. New variants use a simulated price of SGD 150.00, stock of 10 sales packages, and delivery in two to four working days. Existing offers retain their stored values during publication. These amounts are demonstration data, not merchant quotes.

Source product pages provide provenance. They are not checkout links. Community data can be incomplete or incorrect. Ingredient text remains as reported. Missing text does not establish that a product is free of an ingredient. Claims preserve source labels and do not establish efficacy or safety.

## Use the reviewed release

Run `pnpm db:setup` for a local demonstration database. It resets the local catalogue and loads the checked-in 100-record release. Use `pnpm catalog:release` to update product facts while retaining existing offers and order snapshots. Neither command requires model access.

`pnpm eval:prepare` adds two labelled synthetic fixtures to the 100 real records. Use a separate `SHOPAGENT_LOCAL_STATE` directory for evaluation. Runtime and deterministic tests use the checked-in release.

## Reproduce extraction

Follow the [extraction and review workflow](../docs/product-extraction.md). The source selection script reads the fixed export from `.local/beauty.csv.gz`. A new export requires a new reference freeze and evaluation.

This release uses user-authorized AI-assisted review. Each decision records `review_method: ai_assisted`. The reference labels are not independent human ground truth.

Money uses integer SGD cents. A package uses `size`, `pack_quantity`, and computed `total_quantity`. Cart quantity counts sales packages. Unit-price display rounds to the nearest cent. Ranking uses the unrounded ratio.
