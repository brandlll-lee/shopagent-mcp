import type { z } from "zod";
import {
  type batchResultSchema,
  batchSchema,
  type detailResultSchema,
  detailSchema,
  type Failure,
  failure,
  type SearchInput,
  type searchResultSchema,
  searchSchema,
  type summarySchema,
  termsSchema,
} from "./contracts";
import type { Quantity } from "./normalize";
import { candidateSchema } from "./extraction";

type Row = {
  id: string;
  slug: string;
  name: string;
  brands: string;
  category: string;
  purpose: string;
  ingredients: string | null;
  description: string | null;
  enrichment: string | null;
  source: string;
  source_code: string;
  source_url: string;
  source_modified_at: number;
  source_quantity: string;
  variant_id: string;
  sku: string;
  variant_slug: string;
  price: number;
  stock: number;
  quantity: string | null;
  delivery_min_days: number | null;
  delivery_max_days: number | null;
  rank: number;
};
const select =
  "SELECT p.*, v.id AS variant_id, v.sku, v.slug AS variant_slug, v.price, v.stock, v.quantity, v.delivery_min_days, v.delivery_max_days";
const searchSelect =
  "SELECT p.id, p.name, p.brands, p.category, p.purpose, p.source, p.source_url, p.source_quantity, v.id AS variant_id, v.sku, v.slug AS variant_slug, v.price, v.stock, v.quantity, v.delivery_min_days, v.delivery_max_days";

export async function catalogTerms(db: D1Database) {
  const { results } = await db
    .prepare("SELECT key, value FROM catalog_metadata")
    .all<{ key: string; value: string }>();
  return termsSchema.parse(
    Object.fromEntries(results.map(({ key, value }) => [key, value])),
  );
}

function summary(row: Row): z.infer<typeof summarySchema> {
  const quantity: Quantity | null = row.quantity
    ? JSON.parse(row.quantity)
    : null;
  const per = quantity?.size.unit === "piece" ? 1 : 100;
  return {
    source_type: row.source as "open_beauty_facts" | "synthetic_fixture",
    product_id: row.id,
    variant_id: row.variant_id,
    sku: row.sku,
    slug: row.variant_slug,
    name: row.name,
    brands: JSON.parse(row.brands),
    category: row.category,
    purpose: row.purpose,
    package_text: row.source_quantity,
    quantity,
    price: row.price,
    currency: "SGD",
    money_unit: "cents",
    in_stock: row.stock > 0,
    max_quantity: row.stock,
    unit_price: quantity
      ? {
          amount: Math.round((row.price * per) / quantity.total_quantity),
          per,
          basis: quantity.size.unit,
        }
      : null,
    delivery:
      row.delivery_min_days !== null && row.delivery_max_days !== null
        ? {
            min_working_days: row.delivery_min_days,
            max_working_days: row.delivery_max_days,
          }
        : null,
    product_url: row.source_url,
  };
}

function validateRules(input: SearchInput): Failure | null {
  if (
    input.min_price !== undefined &&
    input.max_price !== undefined &&
    input.min_price > input.max_price
  )
    return failure(
      "INVALID_INPUT",
      "min_price exceeds max_price.",
      "Use SGD cents with min_price <= max_price.",
    );
  if (
    input.sort === "unit_price" &&
    (!input.unit_basis || (input.unit_basis === "piece" && !input.category))
  )
    return failure(
      "INVALID_INPUT",
      "Unit comparison needs a basis; piece comparison also needs a category.",
      "Set unit_basis to ml, g, or piece; filter compatible categories for pieces.",
    );
  return null;
}

export async function searchProducts(
  db: D1Database,
  raw: unknown,
): Promise<z.infer<typeof searchResultSchema> | Failure> {
  const parsed = searchSchema.safeParse(raw);
  if (!parsed.success)
    return failure(
      "INVALID_INPUT",
      "Search arguments are invalid.",
      parsed.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; "),
    );
  const input = parsed.data;
  const invalid = validateRules(input);
  if (invalid) return invalid;
  try {
    const aliases: Record<string, string> = {
      shampoos: "shampoo",
      shampooing: "shampoo",
      洗发水: "shampoo",
      洗髮水: "shampoo",
      面霜: "face cream",
      牙膏: "toothpaste",
      香皂: "soap",
      止汗剂: "deodorant",
    };
    const terms = [
      ...new Set(
        (input.q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).flatMap((term) =>
          (aliases[term] ?? term).split(" "),
        ),
      ),
    ];
    const conditions: string[] = [];
    const values: (string | number)[] = [];
    const add = (condition: string, value: string | number) => {
      conditions.push(condition);
      values.push(value);
    };
    if (input.brand)
      add(
        "EXISTS (SELECT 1 FROM json_each(p.brands) WHERE lower(value)=lower(?))",
        input.brand,
      );
    if (input.category) add("p.category=?", input.category);
    if (input.purpose) add("p.purpose=?", input.purpose);
    if (input.ingredient)
      add("instr(lower(p.ingredients), lower(?)) > 0", input.ingredient);
    if (input.min_price !== undefined) add("v.price >= ?", input.min_price);
    if (input.max_price !== undefined) add("v.price <= ?", input.max_price);
    if (input.in_stock) conditions.push("v.stock > 0");
    if (input.max_delivery_days !== undefined)
      add("v.delivery_max_days <= ?", input.max_delivery_days);
    if (input.sort === "unit_price")
      add(
        "json_extract(v.quantity, '$.size.unit') = ?",
        input.unit_basis as string,
      );
    if (
      input.sort === "unit_price" &&
      (await db
        .prepare(
          "SELECT 1 FROM variants WHERE quantity IS NOT NULL AND unit_price_key IS NULL LIMIT 1",
        )
        .first())
    )
      return failure(
        "CATALOG_UNAVAILABLE",
        "Unit-price ordering needs catalogue preparation.",
        "Run pnpm db:setup after migrations.",
      );
    const order = {
      relevance: "rank, v.id",
      price: "v.price, v.id",
      price_desc: "v.price DESC, v.id",
      unit_price: "v.unit_price_key, v.id",
    }[input.sort];
    async function query(mode: "all" | "any", exists = false) {
      const match = terms
        .map((term) => `"${term}"*`)
        .join(mode === "all" ? " AND " : " OR ");
      const where = [
        ...conditions,
        ...(terms.length ? ["product_search MATCH ?"] : []),
      ];
      const sql = `${exists ? "SELECT 1" : `${searchSelect}, ${terms.length ? "bm25(product_search, 0, 10, 6, 4, 3, 1, 1)" : "0"} AS rank`} FROM products p JOIN variants v ON v.product_id=p.id ${terms.length ? "JOIN product_search ON product_search.product_id=p.id" : ""} ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ${exists ? "LIMIT 1" : `ORDER BY ${order} LIMIT ? OFFSET ?`}`;
      return (
        await db
          .prepare(sql)
          .bind(
            ...values,
            ...(terms.length ? [match] : []),
            ...(exists
              ? []
              : [input.limit + 1, (input.page - 1) * input.limit]),
          )
          .all<Row>()
      ).results;
    }
    let match: "all" | "any" | "browse" = terms.length ? "all" : "browse";
    let rows = await query("all");
    if (
      !rows.length &&
      terms.length > 1 &&
      (input.page === 1 || !(await query("all", true)).length)
    ) {
      rows = await query("any");
      match = "any";
    }
    return {
      ok: true,
      terms: await catalogTerms(db),
      products: rows.slice(0, input.limit).map(summary),
      interpreted_query: { terms, match },
      effective_filters: input,
      page: input.page,
      next_page: rows.length > input.limit ? input.page + 1 : null,
    };
  } catch {
    return failure(
      "CATALOG_UNAVAILABLE",
      "The catalogue could not be read.",
      "Retry later. Do not substitute an empty catalogue or invent product facts.",
    );
  }
}

export async function getProduct(
  db: D1Database,
  raw: unknown,
): Promise<z.infer<typeof detailResultSchema> | Failure> {
  const parsed = detailSchema.safeParse(raw);
  if (!parsed.success)
    return failure(
      "INVALID_INPUT",
      "A product identifier is required.",
      "Use an identifier returned by search_products.",
    );
  try {
    const key = parsed.data.product;
    const found = await db
      .prepare(
        `${select}, 0 AS rank FROM products p JOIN variants v ON v.product_id=p.id WHERE p.id=? OR p.slug=? OR v.slug=? OR v.sku=? LIMIT 1`,
      )
      .bind(key, key, key, key)
      .first<Row>();
    if (!found)
      return failure(
        "PRODUCT_NOT_FOUND",
        "The product was not found.",
        "Search again and use a returned product ID, slug, or SKU.",
      );
    const { results } = await db
      .prepare(
        `${select}, 0 AS rank FROM products p JOIN variants v ON v.product_id=p.id WHERE p.id=? ORDER BY v.id`,
      )
      .bind(found.id)
      .all<Row>();
    return {
      ok: true,
      terms: await catalogTerms(db),
      product: {
        id: found.id,
        slug: found.slug,
        name: found.name,
        brands: JSON.parse(found.brands),
        category: found.category,
        purpose: found.purpose,
        ingredients_text: found.ingredients,
        description: found.description,
        enrichment: found.enrichment
          ? candidateSchema.parse(JSON.parse(found.enrichment))
          : null,
        provenance: {
          source: found.source,
          barcode: found.source_code,
          url: found.source_url,
          modified_at: found.source_modified_at,
          raw_quantity: found.source_quantity,
        },
        variants: results.map(summary),
      },
      matched_variant_id:
        key === found.variant_slug || key === found.sku
          ? found.variant_id
          : null,
    };
  } catch {
    return failure(
      "CATALOG_UNAVAILABLE",
      "The catalogue could not be read.",
      "Retry later; do not invent product details.",
    );
  }
}

export async function searchProductsBatch(
  db: D1Database,
  raw: unknown,
): Promise<z.infer<typeof batchResultSchema> | Failure> {
  const parsed = batchSchema.safeParse(raw);
  if (!parsed.success)
    return failure(
      "INVALID_INPUT",
      "The batch must contain 1 to 10 valid queries.",
      "Use search_products arguments without page for each query.",
    );
  try {
    const results = [];
    for (const [index, query] of parsed.data.queries.entries())
      results.push({ index, result: await searchProducts(db, query) });
    return { ok: true, terms: await catalogTerms(db), results };
  } catch {
    return failure(
      "CATALOG_UNAVAILABLE",
      "The catalogue could not be read.",
      "Retry the batch later.",
    );
  }
}
