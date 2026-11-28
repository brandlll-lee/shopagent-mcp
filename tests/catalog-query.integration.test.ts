import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import { searchProducts } from "../src/catalog/service";
import { unitOrderKey } from "../src/catalog/unit-order";

it("bounds each D1 search result to one page plus a next-page sentinel", async () => {
  const returned: number[] = [];
  const statement = (s: D1PreparedStatement): D1PreparedStatement =>
    new Proxy(s, {
      get(target, key) {
        if (key === "bind")
          return (...args: unknown[]) => statement(target.bind(...args));
        if (key === "all")
          return async () => {
            const result = await target.all();
            returned.push(result.results.length);
            return result;
          };
        const value = Reflect.get(target, key);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  const db = new Proxy(env.DB, {
    get(target, key) {
      if (key === "prepare")
        return (sql: string) =>
          sql.includes("JOIN variants")
            ? statement(target.prepare(sql))
            : target.prepare(sql);
      const value = Reflect.get(target, key);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  const result = await searchProducts(db, { limit: 2, sort: "price" });
  expect(result).toMatchObject({ ok: true, next_page: 2 });
  expect(returned).toEqual([3]);
});

it("keeps all-term matching on empty later pages", async () => {
  expect(
    await searchProducts(env.DB, { q: "garnier shampoo", page: 1000 }),
  ).toMatchObject({
    ok: true,
    products: [],
    interpreted_query: { match: "all" },
    next_page: null,
  });
});

it("uses exact SQL unit ordering for close ratios, equal ratios and decimal limits", async () => {
  const ratios = [
    [0, 100],
    [100, 100],
    [200, 200],
    [101, 100.000001],
    [100, 99.999999],
    [1, 1e9],
    [1, 999999999.999999],
    [1e9, 0.000001],
    [1, 0.000001],
  ];
  await env.DB.batch([
    env.DB.prepare("DELETE FROM product_search"),
    env.DB.prepare("DELETE FROM variants"),
    env.DB.prepare("DELETE FROM products"),
  ]);
  const product = "p-ratio";
  await env.DB.prepare(
    "INSERT INTO products (id,slug,name,brands,category,purpose,ingredients,description,source,source_code,source_url,source_modified_at,source_quantity) VALUES (?,'ratio','ratio','[]','soap','body_washing',NULL,NULL,'synthetic_fixture','ratio','urn:ratio',0,'ratio')",
  )
    .bind(product)
    .run();
  const records = ratios.map(([price, total], i) => ({
    id: `v-ratio-${i}`,
    price,
    total,
  }));
  await env.DB.batch(
    records.map((r) =>
      env.DB.prepare(
        "INSERT INTO variants(id,product_id,sku,slug,price,stock,quantity,unit_price_key) VALUES (?,?,?,?,?,1,?,?)",
      ).bind(
        r.id,
        product,
        r.id,
        r.id,
        r.price,
        JSON.stringify({
          size: { value: r.total, unit: "g" },
          pack_quantity: 1,
          total_quantity: r.total,
        }),
        unitOrderKey(r.price, r.total),
      ),
    ),
  );
  const expected = [...records]
    .sort((a, b) => {
      const left = BigInt(a.price) * BigInt(Math.round(b.total * 1e6));
      const right = BigInt(b.price) * BigInt(Math.round(a.total * 1e6));
      return left < right ? -1 : left > right ? 1 : a.id.localeCompare(b.id);
    })
    .map((r) => r.id);
  const actual = [];
  for (let page = 1; page <= 5; page++) {
    const result = await searchProducts(env.DB, {
      sort: "unit_price",
      unit_basis: "g",
      limit: 2,
      page,
    });
    if (!result.ok) throw new Error(result.error.code);
    actual.push(...result.products.map((r) => r.variant_id));
  }
  expect(actual).toEqual(expected);
});
