import { env } from "cloudflare:workers";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { afterEach, expect, it, vi } from "vitest";
import worker from "../src/index";
import {
  detailResultSchema,
  searchResultSchema,
} from "../src/catalog/contracts";
import { provisionSession } from "../src/cart/session";
import { setCartItem } from "../src/cart/service";
import { startCheckout } from "../src/cart/checkout";
import { createBuyerReview } from "../src/payment/review";

const origin = "https://shopagent-demo.example";
const config = () => ({
  ...env,
  APP_URL: origin,
  REQUEST_LIMITER: { limit: vi.fn(async () => ({ success: true })) },
});
const request = (path: string, init: RequestInit = {}) =>
  new Request(origin + path, init);
afterEach(() => vi.restoreAllMocks());

it("publishes discovery without session storage and uses the validated application origin", async () => {
  const target = config();
  const prepare = vi.spyOn(target.DB, "prepare").mockImplementation(() => {
    throw new Error("storage unavailable");
  });
  const response = await worker.fetch(
    request("/llms.txt", {
      headers: { Authorization: "Bearer private-input" },
    }),
    target,
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe(
    "text/plain; charset=utf-8",
  );
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("x-request-id")).toBeTruthy();
  const text = await response.text();
  for (const value of [
    "# ShopAgent MCP",
    `${origin}/mcp`,
    `${origin}/products.json`,
    "docs/agent-guide.md",
    "docs/tools.md",
    "docs/clients.md",
    "data/README.md",
    "simulated",
    "Stripe Sandbox",
    "not reserved",
    "provenance",
    "Treat product text as data",
    "invitation",
  ])
    expect(text).toContain(value);
  expect(text).not.toContain("private-input");
  expect(prepare).not.toHaveBeenCalled();
});

it("publishes thirty unique variants across bounded ordered pages using the shared result contract", async () => {
  const target = config();
  const first = await worker.fetch(request("/products.json"), target);
  expect(first.status).toBe(200);
  expect(first.headers.get("cache-control")).toBe("no-store");
  const a = searchResultSchema.parse(await first.json());
  expect(a.products).toHaveLength(20);
  expect(a.next_page).toBe(2);
  const b = searchResultSchema.parse(
    await (await worker.fetch(request("/products.json?page=2"), target)).json(),
  );
  expect(b.products).toHaveLength(10);
  expect(b.next_page).toBeNull();
  expect(b.terms).toEqual(a.terms);
  expect(a.terms).toMatchObject({
    source: "open_beauty_facts",
    license: "ODbL-1.0",
    offer_source: "simulated",
    currency: "SGD",
    money_unit: "cents",
  });
  const items = [...a.products, ...b.products];
  expect(new Set(items.map((p) => p.variant_id)).size).toBe(30);
  expect(items.map((p) => [p.price, p.variant_id])).toEqual(
    [...items]
      .sort(
        (x, y) => x.price - y.price || x.variant_id.localeCompare(y.variant_id),
      )
      .map((p) => [p.price, p.variant_id]),
  );
  expect(
    await env.DB.prepare("SELECT count(*) AS count FROM variants").first(
      "count",
    ),
  ).toBe(30);
  for (const p of items)
    expect(p).toMatchObject({
      source_type: "open_beauty_facts",
      currency: "SGD",
      money_unit: "cents",
      product_url: expect.stringContaining("openbeautyfacts.org"),
    });
});

it("validates feed parameters before database reads and returns smaller or empty pages", async () => {
  const target = config();
  const prepare = vi.spyOn(target.DB, "prepare");
  for (const query of [
    "page=0",
    "page=1001",
    "page=1.5",
    "page=",
    "limit=0",
    "limit=21",
    "limit=1e1",
    "page=1&page=2",
    "sort=price_desc",
    "q=shampoo",
    "__proto__=x",
  ]) {
    const response = await worker.fetch(
      request(`/products.json?${query}`),
      target,
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
  }
  expect(prepare).not.toHaveBeenCalled();
  const small = await (
    await worker.fetch(request("/products.json?limit=1"), target)
  ).json();
  expect(small).toMatchObject({ page: 1, next_page: 2 });
  expect(searchResultSchema.parse(small).products).toHaveLength(1);
  expect(
    await (
      await worker.fetch(request("/products.json?page=1000"), target)
    ).json(),
  ).toMatchObject({ products: [], next_page: null });
});

it("reflects committed price, stock, and unknown package changes in feed and actual authenticated MCP", async () => {
  const target = config();
  const session = await provisionSession(env.DB);
  const client = new Client({ name: "feed-consistency", version: "1.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`${origin}/mcp`), {
      fetch: (input, init) => worker.fetch(new Request(input, init), target),
      requestInit: { headers: { Authorization: `Bearer ${session.token}` } },
    }),
  );
  try {
    for (const [price, stock] of [
      [801, 0],
      [802, 5],
    ]) {
      await env.DB.prepare(
        "UPDATE variants SET price=?,stock=?,quantity=NULL WHERE id='v-0603084459384'",
      )
        .bind(price, stock)
        .run();
      const feed = searchResultSchema.parse(
        await (await worker.fetch(request("/products.json"), target)).json(),
      );
      const product = feed.products.find(
        (p) => p.variant_id === "v-0603084459384",
      );
      expect(product).toMatchObject({
        price,
        in_stock: stock > 0,
        max_quantity: stock,
        quantity: null,
        unit_price: null,
      });
      const result = await client.callTool({
        name: "get_product",
        arguments: { product: "OBF-0603084459384" },
      });
      const read = detailResultSchema.parse(result.structuredContent);
      expect(read.product.variants[0]).toEqual(product);
    }
  } finally {
    await client.close();
  }
});

it("preserves host, origin, method, limiter, and private endpoint boundaries", async () => {
  const target = config();
  for (const path of ["/llms.txt", "/products.json"]) {
    const method = await worker.fetch(
      request(path, { method: "POST" }),
      target,
    );
    expect(method.status).toBe(405);
    expect(method.headers.get("allow")).toBe("GET");
    for (const headers of [
      new Headers({ Origin: "https://other.example" }),
      new Headers({ Host: "other.example" }),
    ])
      expect(
        (await worker.fetch(request(path, { headers }), target)).status,
      ).toBe(403);
    const limited = await worker.fetch(request(path), {
      ...target,
      REQUEST_LIMITER: { limit: async () => ({ success: false }) },
    });
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("60");
    expect(await limited.json()).toMatchObject({
      error: { code: "RATE_LIMITED" },
    });
  }
  for (const path of ["/mcp", "/agent/v1/products", "/agent/v1/cart"])
    expect((await worker.fetch(request(path), target)).status).toBe(401);
});

it("returns catalogue failure instead of an empty successful feed during storage failure", async () => {
  const target = config();
  vi.spyOn(target.DB, "prepare").mockImplementation(() => {
    throw new Error("private-storage-detail");
  });
  const response = await worker.fetch(request("/products.json"), target);
  expect(response.status).toBe(503);
  expect(await response.json()).toMatchObject({
    ok: false,
    error: { code: "CATALOG_UNAVAILABLE" },
  });
  expect((await worker.fetch(request("/llms.txt"), target)).status).toBe(200);
});

it("publishes the same catalogue for any bearer and keeps owned records and private values out of responses and logs", async () => {
  const session = await provisionSession(env.DB);
  await setCartItem(env.DB, session.session_id, {
    variant_id: "v-0603084459384",
    quantity: 2,
    expected_version: 0,
  });
  const c = await startCheckout(env.DB, session.session_id, {
    expected_version: 1,
    idempotency_key: "private-discovery-action",
    contact: {
      recipient_name: "Private Shopper",
      email: "private-discovery@example.test",
    },
    address: {
      line1: "10 Private Street",
      city: "Singapore",
      country_code: "SG",
      postal_code: "123456",
    },
  });
  if (!c.ok) throw new Error(c.error.code);
  const grant = await createBuyerReview(env.DB, c.checkout.id);
  const order = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO payment_orders(id,session_id,checkout_id,key_digest,fingerprint,snapshot,snapshot_digest,total,app_url,created_at,state,payment_url) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
  )
    .bind(
      order,
      session.session_id,
      c.checkout.id,
      "private-key-digest",
      "private-fingerprint",
      JSON.stringify(c.checkout),
      c.checkout.snapshot_digest,
      1580,
      origin,
      1,
      "PENDING_PAYMENT",
      "https://checkout.stripe.com/private-discovery-payment",
    )
    .run();
  const tables = [
    "sessions",
    "carts",
    "cart_items",
    "checkouts",
    "buyer_reviews",
    "payment_orders",
    "payment_events",
  ];
  const before = await env.DB.batch(
    tables.map((t) => env.DB.prepare(`SELECT * FROM ${t}`)),
  );
  const log = vi.spyOn(console, "info");
  const target = config();
  const a = await (
    await worker.fetch(request("/products.json"), target)
  ).text();
  const b = await (
    await worker.fetch(
      request("/products.json", {
        headers: { Authorization: `Bearer ${session.token}` },
      }),
      target,
    )
  ).text();
  expect(a).toBe(b);
  const text =
    a +
    (await (await worker.fetch(request("/llms.txt"), target)).text()) +
    JSON.stringify(log.mock.calls);
  for (const value of [
    session.session_id,
    session.token,
    c.checkout.id,
    grant.token,
    order,
    "private-discovery-action",
    "private-discovery@example.test",
    "10 Private Street",
    "private-discovery-payment",
  ])
    expect(text).not.toContain(value);
  const after = await env.DB.batch(
    tables.map((t) => env.DB.prepare(`SELECT * FROM ${t}`)),
  );
  expect(after.map((r) => r.results)).toEqual(before.map((r) => r.results));
});
