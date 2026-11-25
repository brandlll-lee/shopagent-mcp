import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import { searchResultSchema } from "../src/catalog/contracts";
import {
  getProduct,
  searchProducts,
  searchProductsBatch,
} from "../src/catalog/service";

it("reads real source facts and simulated sales conditions from D1 (AC-001)", async () => {
  const result = await searchProducts(env.DB, {
    q: "shampoo",
    in_stock: true,
    max_price: 1000,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.code);
  expect(result.products.map((p) => p.variant_id)).toEqual([
    "v-0603084459384",
    "v-0603084459490",
  ]);
  expect(result.terms).toMatchObject({
    source: "open_beauty_facts",
    offer_source: "simulated",
    currency: "SGD",
    money_unit: "cents",
  });
});

it("keeps filters during any-term fallback and handles literal FTS input (AC-006, AC-007, AC-013)", async () => {
  const result = await searchProducts(env.DB, {
    q: 'shampoo " OR nonexistent',
    category: "shampoo",
    max_price: 800,
    in_stock: true,
  });
  expect(result).toMatchObject({
    ok: true,
    interpreted_query: { match: "any" },
    products: [{ variant_id: "v-0603084459384", price: 790 }],
  });
  expect(
    await searchProducts(env.DB, { q: "shampoo", brand: "x' OR 1=1 --" }),
  ).toMatchObject({ ok: true, products: [] });
});

it("applies brand, category, purpose, ingredient, budget, stock, and upper delivery bounds", async () => {
  const result = await searchProducts(env.DB, {
    brand: "colgate",
    category: "toothpaste",
    purpose: "tooth_cleaning",
    ingredient: "SORBITOL",
    min_price: 1,
    max_price: 2000,
    in_stock: true,
    max_delivery_days: 4,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.code);
  expect(result.products.length).toBeGreaterThan(0);
  for (const item of result.products) {
    expect(item.category).toBe("toothpaste");
    expect(item.price).toBeLessThanOrEqual(2000);
    expect(item.max_quantity).toBeGreaterThan(0);
    expect(item.delivery?.max_working_days).toBeLessThanOrEqual(4);
    const detail = await getProduct(env.DB, { product: item.product_id });
    if (!detail.ok) throw new Error(detail.error.code);
    expect(detail.product.ingredients_text?.toLowerCase()).toContain(
      "sorbitol",
    );
  }
});

it("sorts exact unit ratios, reports cents per 100 ml, and paginates stably (AC-004, AC-008)", async () => {
  const first = await searchProducts(env.DB, {
    category: "shampoo",
    sort: "unit_price",
    unit_basis: "ml",
    limit: 2,
  });
  expect(first).toMatchObject({
    ok: true,
    products: [
      {
        variant_id: "v-0603084560691",
        unit_price: { amount: 144, per: 100, basis: "ml" },
      },
      {
        variant_id: "v-0037000537076",
        unit_price: { amount: 148, per: 100, basis: "ml" },
      },
    ],
  });
});

it("returns each unchanged variant once across stable pages (AC-008)", async () => {
  const ids: string[] = [];
  for (let page = 1; page <= 7; page++) {
    const result = await searchProducts(env.DB, {
      sort: "price",
      page,
      limit: 5,
    });
    if (!result.ok) throw new Error(result.error.code);
    searchResultSchema.parse(result);
    ids.push(...result.products.map((p) => p.variant_id));
    if (page === 6 || page === 7) expect(result.next_page).toBeNull();
  }
  expect(ids).toHaveLength(30);
  expect(new Set(ids).size).toBe(30);
});

it("distinguishes invalid input, empty search, and unavailable storage (AC-011)", async () => {
  expect(
    await searchProducts(env.DB, { min_price: 100, max_price: 0 }),
  ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
  expect(await searchProducts(env.DB, { sort: "unit_price" })).toMatchObject({
    ok: false,
    error: { code: "INVALID_INPUT" },
  });
  expect(
    await searchProducts(env.DB, { sort: "unit_price", unit_basis: "piece" }),
  ).toMatchObject({ ok: false });
  expect(await searchProducts(env.DB, { unknown: true })).toMatchObject({
    ok: false,
  });
  expect(await searchProducts(env.DB, { max_price: 0 })).toMatchObject({
    ok: true,
    products: [],
  });
  await env.DB.exec(
    "ALTER TABLE product_search RENAME TO product_search_unavailable",
  );
  try {
    expect(await searchProducts(env.DB, { q: "shampoo" })).toMatchObject({
      ok: false,
      error: { code: "CATALOG_UNAVAILABLE" },
    });
  } finally {
    await env.DB.exec(
      "ALTER TABLE product_search_unavailable RENAME TO product_search",
    );
  }
});

it("resolves product, variant slug, and SKU to the same source record (AC-005)", async () => {
  for (const product of [
    "p-0603084459384",
    "obf-0603084459384",
    "pack-0603084459384",
    "OBF-0603084459384",
  ]) {
    const result = await getProduct(env.DB, { product });
    expect(result).toMatchObject({
      ok: true,
      product: {
        id: "p-0603084459384",
        provenance: { barcode: "0603084459384" },
        variants: [{ price: 790 }],
      },
    });
  }
  expect(await getProduct(env.DB, { product: "missing" })).toMatchObject({
    ok: false,
    error: { code: "PRODUCT_NOT_FOUND" },
  });
});

it("preserves shopping-list order and per-query failures (AC-009)", async () => {
  const result = await searchProductsBatch(env.DB, {
    queries: [
      { category: "soap" },
      { min_price: 2000, max_price: 100 },
      { q: "nothingmatches" },
    ],
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.code);
  expect(result.results[0]).toMatchObject({ index: 0, result: { ok: true } });
  expect(result.results[1]).toMatchObject({
    index: 1,
    result: { ok: false, error: { code: "INVALID_INPUT" } },
  });
  expect(result.results[2]).toMatchObject({
    index: 2,
    result: { ok: true, products: [] },
  });
});
