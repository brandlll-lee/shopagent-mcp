import { env, exports } from "cloudflare:workers";
import { afterEach, expect, it, vi } from "vitest";
import { searchResultSchema } from "../src/catalog/contracts";

afterEach(() => vi.restoreAllMocks());

function get(path: string) {
  return exports.default.fetch(`http://localhost/agent/v1/products${path}`, {
    headers: { Host: "localhost" },
  });
}

it("coerces false and zero explicitly and rejects invalid or repeated values", async () => {
  const response = await get("?in_stock=false&max_price=0");
  expect(response.status).toBe(200);
  expect(searchResultSchema.parse(await response.json())).toMatchObject({
    products: [],
    effective_filters: { in_stock: false, max_price: 0 },
  });
  for (const query of [
    "?in_stock=maybe",
    "?limit=0",
    "?page=1.5",
    "?max_price=",
    "?q=a&q=b",
    "?unknown=1",
    "?max_price=-1",
  ])
    expect((await get(query)).status).toBe(400);
});

it("returns safe detail, JSON, method, and body-size errors", async () => {
  expect((await get("/missing")).status).toBe(404);
  expect((await get("/%ZZ")).status).toBe(400);
  for (const [body, status] of [
    ["{", 400],
    [JSON.stringify({ queries: [] }), 400],
    [JSON.stringify({ queries: [{ q: "x".repeat(33000) }] }), 413],
  ] as const) {
    const response = await exports.default.fetch(
      "http://localhost/agent/v1/products/batch",
      {
        method: "POST",
        headers: { Host: "localhost", "Content-Type": "application/json" },
        body,
      },
    );
    expect(response.status).toBe(status);
  }
  expect((await get("/batch")).status).toBe(405);
});

it("links HTTP and operation outcomes without recording queries or credentials (AC-014)", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  const response = await exports.default.fetch(
    "http://localhost/agent/v1/products?q=private-query-marker&sort=unit_price",
    {
      headers: {
        Host: "localhost",
        Authorization: "Bearer private-auth-marker",
        Cookie: "private-cookie-marker",
      },
    },
  );
  expect(response.status).toBe(400);
  const records = log.mock.calls
    .map(([line]) => JSON.parse(line))
    .filter((r) => r.event !== "span");
  expect(records).toHaveLength(2);
  expect(records[0]).toMatchObject({
    event: "operation",
    tool: "search_products",
    outcome: "error",
    error_code: "INVALID_INPUT",
  });
  expect(records[1]).toMatchObject({
    event: "http",
    status: 400,
    request_id: records[0].request_id,
  });
  expect(response.headers.get("X-Request-Id")).toBe(records[0].request_id);
  expect(JSON.stringify(records)).not.toMatch(
    /private-query-marker|private-auth-marker|private-cookie-marker/,
  );
});

it("preserves source identities after repeating the seed (AC-002)", async () => {
  const bindings = env as typeof env & { TEST_SEED: string[] };
  await env.DB.batch(bindings.TEST_SEED.map((sql) => env.DB.prepare(sql)));
  const response = await get("?limit=20");
  const first = searchResultSchema.parse(await response.json());
  const second = searchResultSchema.parse(
    await (await get("?limit=20&page=2")).json(),
  );
  expect(
    new Set([...first.products, ...second.products].map((p) => p.variant_id))
      .size,
  ).toBe(30);
});

it("reports database failure as 503 rather than an empty result", async () => {
  await env.DB.exec(
    "ALTER TABLE product_search RENAME TO product_search_unavailable",
  );
  try {
    const response = await get("?q=shampoo");
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      ok: false,
      error: { code: "CATALOG_UNAVAILABLE" },
    });
  } finally {
    await env.DB.exec(
      "ALTER TABLE product_search_unavailable RENAME TO product_search",
    );
  }
});
