import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { operatorTarget } from "./operator-db.mjs";
import { searchResultSchema } from "../src/catalog/contracts.ts";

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
  assert.equal(result.products.length, page === 1 ? 20 : 10);
  products.push(...result.products);
  assert.equal(result.next_page, page === 1 ? 2 : null);
  page = result.next_page;
} while (page !== null);
assert.equal(new Set(products.map((p) => p.variant_id)).size, 30);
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
    feed_pages: 2,
  }),
);
