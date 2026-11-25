import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import { searchProducts } from "../src/catalog/service";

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
