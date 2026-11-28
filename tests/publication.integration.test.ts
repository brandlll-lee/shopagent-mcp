import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import { digest } from "../src/cart/session";
import { getProduct } from "../src/catalog/service";
import { publicationPlan, validateReview } from "../src/catalog/publication";
import { purchaseFixture } from "./purchase-fixture";
import { checkoutView, loadCheckout } from "../src/cart/checkout";
import { checkoutSchema } from "../src/cart/contracts";

async function fixture() {
  const records = Array.from({ length: 100 }, (_, index) => ({
    code: String(9000000000000 + index),
    product_name: "Fixture shampoo",
    brands_en: "Fixture",
    quantity: "",
    categories_tags: "en:shampoos",
    ingredients_text: "",
    last_modified_t: "0",
    split: index < 60 ? "development" : "holdout",
  }));
  const source = {
    source: "open_beauty_facts",
    source_url: "https://example.test/export",
    export_sha256: "a".repeat(64),
    downloaded_on: "2026-11-28",
    license: "ODbL-1.0",
    selection: "Synthetic integration fixture",
    records,
  };
  const value = {
    package: null,
    category: "shampoo",
    purpose: "hair_washing",
    ingredients_text: null,
    variant_attributes: [],
    claims: [],
    evidence: [
      {
        path: "category",
        source_field: "categories_tags",
        quote: "en:shampoos",
      },
      {
        path: "purpose",
        source_field: "categories_tags",
        quote: "en:shampoos",
      },
    ],
  };
  const candidateDigest = await digest(JSON.stringify(value));
  const review = {
    kind: "publication",
    source_digest: await digest(JSON.stringify(source)),
    records: records.map((record) => ({
      code: record.code,
      decision: "approved",
      reviewer: "Integration fixture",
      review_method: "ai_assisted",
      reviewed_at: "2026-11-28T00:00:00.000Z",
      value,
      source: record,
      candidate_digest: candidateDigest,
    })),
  };
  const candidates = Object.fromEntries(
    await Promise.all(
      records.map(async (record) => [
        record.code,
        {
          kind: "completed",
          candidate_digest: candidateDigest,
          source_digest: await digest(JSON.stringify(record)),
        },
      ]),
    ),
  );
  return { source, review, candidates, offers: [] };
}

it("requires complete human decisions bound to the current source and candidate", async () => {
  const input = await fixture();
  await expect(
    publicationPlan({
      ...input,
      review: { ...input.review, records: input.review.records.slice(1) },
    }),
  ).rejects.toThrow("100");
  await expect(publicationPlan({ ...input, candidates: {} })).rejects.toThrow(
    "current candidate",
  );
  await expect(
    validateReview(input.source, {
      ...input.review,
      source_digest: "b".repeat(64),
    }),
  ).rejects.toThrow("another source");
  await expect(
    publicationPlan({
      ...input,
      review: { ...input.review, kind: "reference" },
    }),
  ).rejects.toThrow("reference review");
});

it("publishes atomically, preserves historical purchases, and supports repeat publication", async () => {
  const input = await fixture();
  const purchase = await purchaseFixture();
  const before = await env.DB.prepare(
    "SELECT snapshot,snapshot_digest FROM checkouts WHERE id=?",
  )
    .bind(purchase.checkout.checkout_id)
    .first();
  const plan = await publicationPlan(input);
  await env.DB.batch(plan.queries.map((query) => env.DB.prepare(query)));
  await env.DB.batch(plan.queries.map((query) => env.DB.prepare(query)));
  expect(
    await env.DB.prepare(
      "SELECT count(*) AS n FROM products WHERE source_code LIKE '9000000%'",
    ).first("n"),
  ).toBe(100);
  expect(
    await env.DB.prepare(
      "SELECT snapshot,snapshot_digest FROM checkouts WHERE id=?",
    )
      .bind(purchase.checkout.checkout_id)
      .first(),
  ).toEqual(before);
  const result = await getProduct(env.DB, { product: "p-9000000000000" });
  expect(result).toMatchObject({
    ok: true,
    product: {
      enrichment: { category: "shampoo" },
      variants: [{ quantity: null, price: 15000 }],
    },
  });
});

it("rolls back every product when one statement fails", async () => {
  const plan = await publicationPlan(await fixture());
  await expect(
    env.DB.batch(
      [...plan.queries, "INSERT INTO missing_table VALUES (1)"].map((query) =>
        env.DB.prepare(query),
      ),
    ),
  ).rejects.toThrow();
  expect(
    await env.DB.prepare(
      "SELECT count(*) AS n FROM products WHERE source_code LIKE '9000000%'",
    ).first("n"),
  ).toBe(0);
});

it("reads recorded package facts without changing a stored checkout or its digest", async () => {
  const purchase = await purchaseFixture();
  const stored = await env.DB.prepare(
    "SELECT snapshot FROM checkouts WHERE id=?",
  )
    .bind(purchase.checkout.checkout_id)
    .first<string>("snapshot");
  if (!stored) throw new Error("Expected a checkout snapshot");
  const snapshot = checkoutSchema.parse(JSON.parse(stored));
  const recorded = { per_unit: 370, pack_count: 1, total: 370, basis: "ml" };
  const text = JSON.stringify({
    ...snapshot,
    cart: {
      ...snapshot.cart,
      items: snapshot.cart.items.map((item) => ({
        ...item,
        package_quantity: recorded,
      })),
    },
    quote: {
      ...snapshot.quote,
      items: snapshot.quote.items.map((item) => ({
        ...item,
        package_quantity: recorded,
      })),
    },
  });
  const fingerprint = await digest(text);
  await env.DB.prepare(
    "UPDATE checkouts SET snapshot=?,snapshot_digest=? WHERE id=?",
  )
    .bind(text, fingerprint, purchase.checkout.checkout_id)
    .run();
  const row = await loadCheckout(
    env.DB,
    purchase.session.session_id,
    purchase.checkout.checkout_id,
  );
  if (!row) throw new Error("Expected a recorded checkout");
  const view = await checkoutView(env.DB, row);
  expect(view.cart.items[0].package_quantity).toEqual({
    size: { value: 370, unit: "ml" },
    pack_quantity: 1,
    total_quantity: 370,
  });
  expect(
    await env.DB.prepare(
      "SELECT snapshot,snapshot_digest FROM checkouts WHERE id=?",
    )
      .bind(row.id)
      .first(),
  ).toEqual({ snapshot: text, snapshot_digest: fingerprint });
});
