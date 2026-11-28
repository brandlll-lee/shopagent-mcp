import { z } from "zod";
import { digest } from "../cart/session.ts";
import { candidateSchema, validateCandidate } from "./extraction.ts";
import { unitOrderKey } from "./unit-order.ts";

export const sourceRecordSchema = z.strictObject({
  code: z.string().regex(/^\d+$/),
  product_name: z.string().min(1),
  generic_name: z.string().optional(),
  brands_en: z.string(),
  brands_tags: z.string().optional(),
  quantity: z.string(),
  categories_tags: z.string(),
  categories_en: z.string().optional(),
  ingredients_text: z.string(),
  labels_en: z.string().optional(),
  packaging_text: z.string().optional(),
  last_modified_t: z.string(),
  split: z.enum(["development", "holdout"]),
});
export const sourceDatasetSchema = z.object({
  source: z.literal("open_beauty_facts"),
  source_url: z.string().url(),
  export_sha256: z.string().regex(/^[a-f0-9]{64}$/),
  downloaded_on: z.string(),
  license: z.literal("ODbL-1.0"),
  selection: z.string(),
  records: z.array(sourceRecordSchema).length(100),
});
export const reviewSchema = z.strictObject({
  kind: z.enum(["reference", "publication"]),
  source_digest: z.string().regex(/^[a-f0-9]{64}$/),
  records: z.array(
    z.strictObject({
      code: z.string(),
      decision: z.enum(["approved", "rejected"]),
      reviewer: z.string().trim().min(1),
      review_method: z.enum(["human", "ai_assisted"]),
      reviewed_at: z.string().datetime(),
      value: candidateSchema,
      source: sourceRecordSchema,
      candidate_digest: z.string().nullable(),
    }),
  ),
});

export async function validateReview(source: unknown, input: unknown) {
  const dataset = sourceDatasetSchema.parse(source);
  const review = reviewSchema.parse(input);
  if ((await digest(JSON.stringify(source))) !== review.source_digest)
    throw new Error("The review belongs to another source snapshot");
  if (
    new Set(dataset.records.map((record) => record.code)).size !== 100 ||
    review.records.length !== 100 ||
    new Set(review.records.map((record) => record.code)).size !== 100
  )
    throw new Error("Review all 100 distinct records before acceptance");
  const approved = [];
  for (const record of dataset.records) {
    const decision = review.records.find((entry) => entry.code === record.code);
    if (decision?.decision !== "approved")
      throw new Error(`Record ${record.code} awaits review approval`);
    if (
      (await digest(JSON.stringify(record))) !==
      (await digest(JSON.stringify(decision.source)))
    )
      throw new Error(`Record ${record.code} changed after review`);
    const value = validateCandidate(record, decision.value);
    if (value.kind === "invalid")
      throw new Error(`Record ${record.code} has invalid reviewed fields`);
    approved.push({ record, decision, value });
  }
  return { dataset, review, approved };
}

const existingOfferSchema = z.object({
  id: z.string(),
  price: z.number().int().nonnegative(),
  stock: z.number().int().nonnegative(),
});
const literal = (value: string | number | null) =>
  value === null
    ? "NULL"
    : typeof value === "number"
      ? String(value)
      : `'${value.replaceAll("'", "''")}'`;

export async function publicationPlan(input: {
  source: unknown;
  review: unknown;
  candidates: unknown;
  offers: unknown;
}) {
  const { approved, review } = await validateReview(input.source, input.review);
  if (review.kind !== "publication")
    throw new Error("A reference review cannot publish products");
  const offers = z.array(existingOfferSchema).parse(input.offers);
  const candidates = z
    .record(
      z.string(),
      z.object({
        kind: z.string(),
        candidate_digest: z.string().optional(),
        source_digest: z.string().optional(),
      }),
    )
    .parse(input.candidates);
  const queries: string[] = [];
  for (const { record, decision, value } of approved) {
    const candidate = candidates[record.code];
    if (
      candidate?.kind !== "completed" ||
      !decision.candidate_digest ||
      candidate.candidate_digest !== decision.candidate_digest ||
      candidate.source_digest !== (await digest(JSON.stringify(record)))
    )
      throw new Error(
        `Record ${record.code} needs review of its current candidate`,
      );
    if (!value.candidate.category || !value.candidate.purpose)
      throw new Error(
        `Record ${record.code} needs a category and purpose before publication`,
      );
    const id = `p-${record.code}`,
      variant = `v-${record.code}`;
    const offer = offers.find((entry) => entry.id === variant);
    const price = offer?.price ?? 15000;
    const stock = offer?.stock ?? 10;
    const modified = /^\d+$/.test(record.last_modified_t)
      ? Number(record.last_modified_t)
      : Date.parse(record.last_modified_t) / 1000;
    if (!Number.isSafeInteger(modified))
      throw new Error(`Invalid source timestamp for ${record.code}`);
    const columns = [
      "id",
      "slug",
      "name",
      "brands",
      "category",
      "purpose",
      "ingredients",
      "description",
      "source",
      "source_code",
      "source_url",
      "source_modified_at",
      "source_quantity",
      "enrichment",
    ];
    const values = [
      id,
      `obf-${record.code}`,
      record.product_name,
      JSON.stringify(
        record.brands_en
          .split(",")
          .map((brand) => brand.trim())
          .filter(Boolean),
      ),
      value.candidate.category,
      value.candidate.purpose,
      value.candidate.ingredients_text,
      null,
      "open_beauty_facts",
      record.code,
      `https://world.openbeautyfacts.org/product/${record.code}`,
      modified,
      record.quantity,
      JSON.stringify(value.candidate),
    ];
    queries.push(
      `INSERT INTO products (${columns.join(",")}) VALUES (${values.map(literal).join(",")}) ON CONFLICT(id) DO UPDATE SET ${columns
        .filter((column) => column !== "id")
        .map((column) => `${column}=excluded.${column}`)
        .join(",")};`,
    );
    const quantity = value.quantity ? JSON.stringify(value.quantity) : null;
    const orderKey = value.quantity
      ? unitOrderKey(price, value.quantity.total_quantity)
      : null;
    queries.push(
      `INSERT INTO variants (id,product_id,sku,slug,price,stock,quantity,delivery_min_days,delivery_max_days,unit_price_key) VALUES (${[variant, id, `OBF-${record.code}`, `pack-${record.code}`, price, stock, quantity, 2, 4, orderKey].map(literal).join(",")}) ON CONFLICT(id) DO UPDATE SET quantity=excluded.quantity,unit_price_key=excluded.unit_price_key;`,
    );
    queries.push(`DELETE FROM product_search WHERE product_id=${literal(id)};`);
    queries.push(
      `INSERT INTO product_search (product_id,name,brands,category,purpose,ingredients,description) SELECT id,name,brands,category,purpose,ingredients,description FROM products WHERE id=${literal(id)};`,
    );
  }
  const release = await digest(JSON.stringify(input.review));
  queries.push(
    `INSERT INTO catalog_metadata (key,value) VALUES ('dataset_version',${literal(`reviewed-${release.slice(0, 16)}`)}),('digest',${literal(release)}) ON CONFLICT(key) DO UPDATE SET value=excluded.value;`,
  );
  return { queries, release };
}
