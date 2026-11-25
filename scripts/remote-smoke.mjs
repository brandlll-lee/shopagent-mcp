import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { operatorTarget } from "./operator-db.mjs";

const { origin } = await operatorTarget(["--remote"]);
const { version } = JSON.parse(
  await readFile(new URL("../package.json", import.meta.url), "utf8"),
);
const health = await fetch(`${origin}/health`);
assert.equal(health.status, 200);
assert.deepEqual(await health.json(), { status: "ok", version });
assert.ok(health.headers.get("x-request-id"));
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
  }),
);
