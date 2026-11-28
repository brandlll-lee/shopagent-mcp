import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { normalizeQuantity } from "../src/catalog/normalize.ts";
import { publicationPlan } from "../src/catalog/publication.ts";
import { unitOrderKey } from "../src/catalog/unit-order.ts";

export async function buildSeed(evaluation = false) {
  const read = async (name) =>
    JSON.parse(
      await readFile(new URL(`../data/${name}`, import.meta.url), "utf8"),
    );
  const source = await read("beauty-source.json");
  const review = await read("review.json");
  const offers = await read("offers.json");
  assert.equal(source.records.length, 30);
  assert.equal(new Set(source.records.map((r) => r.code)).size, 30);
  assert.equal(offers.source, "simulated");
  assert.equal(offers.currency, "SGD");
  if (evaluation) {
    const fixtures = JSON.parse(
      await readFile(
        new URL("../evals/fixtures.json", import.meta.url),
        "utf8",
      ),
    );
    for (const fixture of fixtures) {
      source.records.push({ ...fixture, source_type: "synthetic_fixture" });
      review.push(fixture);
      offers.offers.push(fixture);
    }
  }
  const digest = createHash("sha256")
    .update(JSON.stringify({ source, review, offers }))
    .digest("hex");
  const metadata = {
    dataset_version: `obf-${source.downloaded_on}-${digest.slice(0, 12)}${evaluation ? "-eval" : ""}`,
    digest,
    source: source.source,
    source_url: "https://world.openbeautyfacts.org/data",
    license: source.license,
    attribution:
      "Contains data from Open Beauty Facts, available under the Open Database License.",
    offer_source: "simulated",
    currency: "SGD",
    money_unit: "cents",
  };
  const literal = (value) =>
    value === null
      ? "NULL"
      : typeof value === "number"
        ? String(value)
        : `'${String(value).replaceAll("'", "''")}'`;
  const insert = (table, row) =>
    `INSERT INTO ${table} (${Object.keys(row).join(",")}) VALUES (${Object.values(row).map(literal).join(",")});`;
  const sql = [
    "DELETE FROM product_search;",
    "DELETE FROM variants;",
    "DELETE FROM products;",
    "DELETE FROM catalog_metadata;",
    ...Object.entries(metadata).map(([key, value]) =>
      insert("catalog_metadata", { key, value }),
    ),
  ];
  for (const record of source.records) {
    const classification = review.find((r) => r.code === record.code);
    const offer = offers.offers.find((r) => r.code === record.code);
    assert(
      classification &&
        record.categories_tags
          .split(",")
          .includes(classification.category_evidence),
    );
    assert(
      offer &&
        Number.isSafeInteger(offer.price) &&
        offer.price >= 0 &&
        offer.price <= 1e9 &&
        Number.isSafeInteger(offer.stock) &&
        offer.stock >= 0,
    );
    const quantity = normalizeQuantity(record.quantity);
    const product = {
      id: `p-${record.code}`,
      slug: `obf-${record.code}`,
      name: record.product_name,
      brands: JSON.stringify(
        record.brands_en
          .split(",")
          .map((b) => b.trim())
          .filter(Boolean),
      ),
      category: classification.category,
      purpose: classification.purpose,
      ingredients: record.ingredients_text || null,
      description: record.description ?? null,
      source: record.source_type ?? source.source,
      source_code: record.code,
      source_url:
        record.source_type === "synthetic_fixture"
          ? `urn:shopagent:fixture:${record.code}`
          : `https://world.openbeautyfacts.org/product/${record.code}`,
      source_modified_at: /^\d+$/.test(record.last_modified_t)
        ? Number(record.last_modified_t)
        : Date.parse(record.last_modified_t) / 1000,
      source_quantity: record.quantity,
    };
    assert(Number.isSafeInteger(product.source_modified_at));
    sql.push(insert("products", product));
    sql.push(
      insert("variants", {
        id: `v-${record.code}`,
        product_id: product.id,
        sku: `OBF-${record.code}`,
        slug: `pack-${record.code}`,
        price: offer.price,
        stock: offer.stock,
        quantity: quantity ? JSON.stringify(quantity) : null,
        unit_price_key: quantity
          ? unitOrderKey(offer.price, quantity.total_quantity)
          : null,
        delivery_min_days: offer.delivery_min_days,
        delivery_max_days: offer.delivery_max_days,
      }),
    );
    sql.push(
      insert("product_search", {
        product_id: product.id,
        name: product.name,
        brands: record.brands_en,
        category: classification.category.replaceAll("_", " "),
        purpose: classification.purpose.replaceAll("_", " "),
        ingredients: product.ingredients,
        description: product.description ?? "",
      }),
    );
  }
  const release = await read("catalog-release.json");
  const extraction = await read("extraction-source.json");
  const plan = await publicationPlan({
    source: extraction,
    ...release,
    offers: offers.offers.map((offer) => ({
      id: `v-${offer.code}`,
      price: offer.price,
      stock: offer.stock,
    })),
  });
  sql.push(...plan.queries);
  metadata.dataset_version = `reviewed-${plan.release.slice(0, 16)}${evaluation ? "-eval" : ""}`;
  metadata.digest = plan.release;
  if (evaluation) {
    metadata.digest = createHash("sha256")
      .update(JSON.stringify({ release: plan.release, source, offers }))
      .digest("hex");
    sql.push(
      `UPDATE catalog_metadata SET value=${literal(metadata.dataset_version)} WHERE key='dataset_version';`,
    );
    sql.push(
      `UPDATE catalog_metadata SET value=${literal(metadata.digest)} WHERE key='digest';`,
    );
  }
  return { sql: `${sql.join("\n")}\n`, queries: sql, metadata };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const evaluation = process.argv.includes("--evaluation");
  const { sql, metadata } = await buildSeed(evaluation);
  await mkdir(new URL("../.local/", import.meta.url), { recursive: true });
  await writeFile(new URL("../.local/catalog-seed.sql", import.meta.url), sql);
  console.log(
    `Prepared ${metadata.dataset_version}: ${evaluation ? 102 : 100} products and variants.`,
  );
}
