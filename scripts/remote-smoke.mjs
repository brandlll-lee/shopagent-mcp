import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { searchResultSchema } from "../src/catalog/contracts.ts";
import { operatorTarget } from "./operator-db.mjs";

const { origin } = await operatorTarget(["--remote"]);
const { version } = JSON.parse(
  await readFile(new URL("../package.json", import.meta.url), "utf8"),
);
const health = await fetch(`${origin}/health`);
assert.equal(health.status, 200);
assert.deepEqual(await health.json(), { status: "ok", version });
assert.ok(health.headers.get("x-request-id"));
const discovery = await fetch(`${origin}/llms.txt`);
assert.equal(discovery.status, 200);
assert.equal(discovery.headers.get("cache-control"), "no-store");
assert.match(
  discovery.headers.get("content-type"),
  /text\/plain; charset=utf-8/,
);
const text = await discovery.text();
assert.ok(text.includes(`${origin}/mcp`));
assert.ok(text.includes(`${origin}/products.json`));
const links = [
  ...text.matchAll(/\]\((https:\/\/raw\.githubusercontent\.com\/[^)]+)\)/g),
].map((match) => match[1]);
assert.equal(links.length, 4);
for (const link of links) {
  const response = await fetch(link);
  assert.equal(response.status, 200, link);
  assert.ok((await response.text()).length > 100, link);
}
const products = [];
let page = 1;
let terms;
do {
  const response = await fetch(`${origin}/products.json?page=${page}`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const result = searchResultSchema.parse(await response.json());
  assert.equal(result.page, page);
  if (terms) assert.deepEqual(result.terms, terms);
  terms = result.terms;
  assert.equal(result.products.length, 20);
  products.push(...result.products);
  assert.equal(result.next_page, page < 5 ? page + 1 : null);
  page = result.next_page;
} while (page !== null);
assert.equal(new Set(products.map((p) => p.variant_id)).size, 100);
assert.equal(terms.offer_source, "simulated");
assert.deepEqual(
  products,
  [...products].sort(
    (a, b) => a.price - b.price || a.variant_id.localeCompare(b.variant_id),
  ),
);
assert.equal((await fetch(`${origin}/products.json?limit=21`)).status, 400);
assert.equal(
  (await fetch(`${origin}/products.json`, { method: "POST" })).status,
  405,
);
const catalogue = await fetch(`${origin}/agent/v1/products`);
assert.equal(catalogue.status, 401);
const mcp = await fetch(`${origin}/mcp`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  },
  body: JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2025-11-25",
      capabilities: {},
      clientInfo: { name: "release-smoke", version: "1.0.0" },
    },
  }),
});
assert.equal(mcp.status, 401);
assert.match(mcp.headers.get("www-authenticate"), /^Bearer /);
const foreign = await fetch(`${origin}/health`, {
  headers: { Origin: "https://other.example" },
});
assert.equal(foreign.status, 403);
const session = JSON.parse(
  execFileSync(process.execPath, ["scripts/session-setup.mjs", "--remote"], {
    encoding: "utf8",
    stdio: "pipe",
  }),
);
const traceId = randomBytes(16).toString("hex");
const rootId = randomBytes(8).toString("hex");
const rootStart = performance.now();
const rootStartedAt = new Date().toISOString();
const attempts = [];
async function call(name, arguments_) {
  const parent = randomBytes(8).toString("hex");
  const start = performance.now();
  const startedAt = new Date().toISOString();
  const response = await fetch(`${origin}/mcp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: `Bearer ${session.token}`,
      traceparent: `00-${traceId}-${parent}-01`,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: attempts.length + 1,
      method: name === "tools/list" ? name : "tools/call",
      params: name === "tools/list" ? {} : { name, arguments: arguments_ },
    }),
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-trace-id"), traceId);
  const text = await response.text();
  const result = JSON.parse(
    text.startsWith("event:")
      ? text
          .split("\n")
          .find((line) => line.startsWith("data: "))
          .slice(6)
      : text,
  );
  attempts.push({
    event: "span",
    trace_id: traceId,
    span_id: parent,
    parent_span_id: rootId,
    name,
    component: "smoke",
    kind: "client",
    started_at: startedAt,
    ended_at: new Date().toISOString(),
    duration_ms: performance.now() - start,
    outcome: result.result?.isError ? "error" : "success",
    request_id: response.headers.get("x-request-id"),
  });
  return result.result;
}
try {
  const listed = await call("tools/list");
  assert.equal(listed.tools.length, 12);
  const item = { variant_id: "v-0603084459384", quantity: 1 };
  const first = (await call("create_cart", { items: [item] })).structuredContent
    .cart;
  const second = (await call("create_cart", { items: [item] }))
    .structuredContent.cart;
  assert.notEqual(first.cart_id, second.cart_id);
  const quote = (await call("quote_cart", { cart_id: first.cart_id }))
    .structuredContent.quote;
  const args = {
    cart_id: first.cart_id,
    version: first.version,
    expected_total: quote.total,
    idempotency_key: "hosted-smoke-checkout",
  };
  const checkout = (await call("create_checkout", args)).structuredContent;
  assert.equal(checkout.ok, true);
  const replay = (await call("create_checkout", args)).structuredContent;
  assert.equal(replay.replayed, true);
  assert.equal(checkout.checkout.checkout_id, replay.checkout.checkout_id);
  const locked = (
    await call("create_checkout", {
      ...args,
      idempotency_key: "hosted-smoke-second",
    })
  ).structuredContent;
  assert.equal(locked.error.code, "cart_locked");
  const cart = (await call("get_cart", { cart_id: first.cart_id }))
    .structuredContent.cart;
  assert.equal(cart.state, "LOCKED");
  console.log(
    JSON.stringify({
      event: "hosted_lifecycle_smoke",
      trace_id: traceId,
      tools: 12,
      independent_carts: true,
      exact_replay: true,
      lock_enforced: true,
      root: {
        event: "span",
        trace_id: traceId,
        span_id: rootId,
        parent_span_id: null,
        name: "hosted.lifecycle",
        component: "smoke",
        kind: "internal",
        started_at: rootStartedAt,
        ended_at: new Date().toISOString(),
        duration_ms: performance.now() - rootStart,
        outcome: "success",
      },
      attempts,
    }),
  );
} finally {
  execFileSync(
    process.execPath,
    ["scripts/session-revoke.mjs", session.session_id, "--remote"],
    { stdio: "pipe" },
  );
}
console.log(
  JSON.stringify({
    origin,
    version,
    health: 200,
    catalogue: 401,
    mcp: 401,
    foreign_origin: 403,
    discovery: 200,
    published_documents: links.length,
    feed_variants: products.length,
    feed_pages: Math.ceil(products.length / 20),
  }),
);
