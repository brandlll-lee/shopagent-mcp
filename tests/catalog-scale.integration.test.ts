import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import { searchProducts } from "../src/catalog/service";

function observeDatabase(
  db: D1Database,
  reads: { sql: string; returned_rows: number; meta: D1Meta }[],
): D1Database {
  const observeStatement = (
    s: D1PreparedStatement,
    sql: string,
  ): D1PreparedStatement =>
    new Proxy(s, {
      get(target, key) {
        if (key === "bind")
          return (...args: unknown[]) =>
            observeStatement(target.bind(...args), sql);
        if (key === "all")
          return async () => {
            const result = await target.all();
            reads.push({
              sql,
              returned_rows: result.results.length,
              meta: result.meta,
            });
            if (sql.includes("JOIN variants"))
              expect(result.results.length).toBeLessThanOrEqual(21);
            return result;
          };
        const value = Reflect.get(target, key);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  return new Proxy(db, {
    get(target, key) {
      if (key === "prepare")
        return (sql: string) => observeStatement(target.prepare(sql), sql);
      const value = Reflect.get(target, key);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

for (const count of [300, 30_000]) {
  it(`checks deterministic ordering and query measurements at ${count} variants`, async ({
    annotate,
  }) => {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM product_search"),
      env.DB.prepare("DELETE FROM variants"),
      env.DB.prepare("DELETE FROM products"),
      env.DB.prepare(`WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i < ?)
        INSERT INTO products (id,slug,name,brands,category,purpose,ingredients,description,source,source_code,source_url,source_modified_at,source_quantity) SELECT printf('p-%06d',i),printf('s-%06d',i),'scale soap','["Scale"]','soap','body_washing','aqua','scale fixture','synthetic_fixture',printf('%06d',i),'urn:scale',0,'100 g' FROM n`).bind(
        count,
      ),
      env.DB.prepare(
        `INSERT INTO variants (id,product_id,sku,slug,price,stock,quantity,delivery_min_days,delivery_max_days,unit_price_key) SELECT replace(id,'p-','v-'),id,slug,slug,(CAST(source_code AS INTEGER)*37)%1000,10,'{"size":{"value":100,"unit":"g"},"pack_quantity":1,"total_quantity":100}',1,3,printf('%018d',(CAST(source_code AS INTEGER)*37)%1000)||'000000000000000000000000000000000000' FROM products`,
      ),
      env.DB.prepare(
        "INSERT INTO product_search SELECT id,name,brands,category,purpose,ingredients,description FROM products",
      ),
    ]);
    const fixtures = Array.from({ length: count }, (_, i) => ({
      id: `v-${String(i + 1).padStart(6, "0")}`,
      price: ((i + 1) * 37) % 1000,
    }));
    const ordered = [...fixtures].sort(
      (a, b) => a.price - b.price || a.id.localeCompare(b.id),
    );
    const reports = [];
    const reads: { sql: string; returned_rows: number; meta: D1Meta }[] = [];
    const observed = observeDatabase(env.DB, reads);
    const lastFilteredPage = Math.ceil(
      fixtures.filter((p) => p.price <= 50).length / 20,
    );
    for (const input of [
      { sort: "price", page: 1 },
      { sort: "price", page: Math.min(1000, Math.ceil(count / 40)) },
      { sort: "price_desc", page: 1 },
      { sort: "relevance", q: "scale soap", page: 1 },
      { sort: "unit_price", unit_basis: "g", page: 1 },
      { sort: "price", max_price: 10, page: 1 },
      { sort: "price", max_price: 50, page: lastFilteredPage },
      { sort: "price", max_price: 10, page: 1000 },
    ]) {
      const timings = [];
      let result: Awaited<ReturnType<typeof searchProducts>> | undefined;
      for (let run = 0; run < 7; run++) {
        const start = performance.now();
        result = await searchProducts(observed, { ...input, limit: 20 });
        if (run >= 2) timings.push(performance.now() - start);
      }
      if (!result?.ok) throw new Error(JSON.stringify(result));
      const oracle =
        input.sort === "price_desc"
          ? [...fixtures].sort(
              (a, b) => b.price - a.price || a.id.localeCompare(b.id),
            )
          : input.sort === "relevance"
            ? fixtures
            : ordered;
      const filtered =
        input.max_price === undefined
          ? oracle
          : oracle.filter((p) => p.price <= (input.max_price ?? Infinity));
      expect(result.products.map((p) => p.variant_id)).toEqual(
        filtered.slice((input.page - 1) * 20, input.page * 20).map((p) => p.id),
      );
      timings.sort((a, b) => a - b);
      reports.push({
        input,
        median_ms: timings[2],
        p95_ms: timings[4],
        query_reads: reads.splice(0).slice(-2),
      });
    }
    const plans = [];
    for (const query of [
      "SELECT id FROM variants ORDER BY price,id LIMIT 21",
      "SELECT id FROM variants WHERE json_extract(quantity, '$.basis')='g' ORDER BY unit_price_key,id LIMIT 21",
      "SELECT v.id FROM products p JOIN variants v ON v.product_id=p.id WHERE p.category='soap' AND v.stock>0 ORDER BY v.price,v.id LIMIT 21",
      "SELECT v.id FROM product_search JOIN products p ON p.id=product_search.product_id JOIN variants v ON v.product_id=p.id WHERE product_search MATCH 'soap' ORDER BY bm25(product_search,0,10,6,4,3,1,1),v.id LIMIT 21",
    ])
      plans.push({
        query,
        plan: (await env.DB.prepare(`EXPLAIN QUERY PLAN ${query}`).all())
          .results,
      });
    await annotate(
      JSON.stringify({
        type: "scale-evidence",
        count,
        warmup: 2,
        samples: 5,
        limit: 20,
        reports,
        plans,
      }),
      "scale-evidence",
    );
  }, 120_000);
}
