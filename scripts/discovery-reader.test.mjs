import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readPublicUrl } from "./discovery-reader.mjs";

test("reads actual public HTTP, records the response, and sends no credential", async () => {
  const directory = await mkdtemp(join(tmpdir(), "shopagent-reader-"));
  const log = join(directory, "reads.jsonl");
  const server = createServer((request, response) => {
    assert.equal(request.headers.authorization, undefined);
    response.setHeader("x-request-id", "observed-request");
    response.end("actual public response");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    const result = await readPublicUrl(`${origin}/llms.txt`, origin, log);
    assert.deepEqual(result, {
      url: `${origin}/llms.txt`,
      status: 200,
      text: "actual public response",
    });
    const record = JSON.parse(await readFile(log, "utf8"));
    assert.equal(record.body, result.text);
    assert.equal(record.request_id, "observed-request");
    assert.match(record.sha256, /^[a-f0-9]{64}$/);
    for (const suffix of [
      "/mcp",
      "/agent/v1/cart",
      "/llms.txt?token=x",
      "/products.json?page=0",
      "/products.json?page=1&page=2",
      "/products.json?limit=21",
      "/products.json#x",
    ])
      await assert.rejects(readPublicUrl(origin + suffix, origin, log));
    await assert.rejects(
      readPublicUrl("https://other.example/llms.txt", origin, log),
    );
    assert.equal((await readFile(log, "utf8")).trim().split("\n").length, 1);
    for (const path of [
      "/docs/",
      "/docs/evaluations/",
      "/zh-cn/docs/connect/",
      "/site-assets/evidence/specs/10-product-extraction/evidence/extraction.json",
    ])
      assert.equal(
        (await readPublicUrl(origin + path, origin, log)).status,
        200,
      );
    for (const path of [
      "/docs/private/",
      "/docs/?token=x",
      "/docs/#secret",
      "/site-assets/evidence/private.json",
    ])
      await assert.rejects(readPublicUrl(origin + path, origin, log));
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(directory, { recursive: true });
  }
});

test("records a real redirect without following its destination", async () => {
  const directory = await mkdtemp(join(tmpdir(), "shopagent-reader-"));
  const server = createServer((_request, response) => {
    response.writeHead(302, { Location: "https://other.example/private" });
    response.end("redirect");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    const result = await readPublicUrl(
      `${origin}/products.json`,
      origin,
      join(directory, "reads.jsonl"),
    );
    assert.equal(result.status, 302);
    assert.equal(result.text, "redirect");
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(directory, { recursive: true });
  }
});
