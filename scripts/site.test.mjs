import assert from "node:assert/strict";
import { test } from "node:test";
import { localize, pageManifest, resolveLink } from "../site/lib/manifest.mjs";
import {
  copyText,
  searchEntries,
} from "../site/public/site-assets/interactions.js";
import { searchDocument, validateManifest } from "./site-check.mjs";

test("manifest rejects duplicate and reserved routes", () => {
  assert.throws(() => validateManifest([...pageManifest, pageManifest[0]]));
  assert.throws(() => validateManifest([{ path: "/mcp/" }]));
});
test("search matches article text, Chinese text, locale, and empty input", () => {
  const entries = [
    {
      locale: "en",
      title: "Tools",
      text: "Version conflict",
      url: "/docs/tools/",
    },
    {
      locale: "zh-cn",
      title: "工具",
      text: "读取购物车",
      url: "/zh-cn/docs/tools/",
    },
  ];
  assert.equal(searchEntries(entries, "CONFLICT", "en").length, 1);
  assert.equal(searchEntries(entries, "购物车", "zh-cn").length, 1);
  assert.equal(searchEntries(entries, "conflict", "zh-cn").length, 0);
  assert.equal(searchEntries(entries, "", "en").length, 1);
  assert.equal(
    searchDocument("<script>private()</script><h2>Public</h2>"),
    "Public",
  );
});
test("copy preserves multiline text and propagates clipboard failure", async () => {
  let copied;
  await copyText("line 1\nline 2", {
    writeText: async (value) => {
      copied = value;
    },
  });
  assert.equal(copied, "line 1\nline 2");
  await assert.rejects(
    copyText("text", {
      writeText: async () => {
        throw Error("denied");
      },
    }),
  );
  await assert.rejects(copyText("text", undefined));
});

test("every page has an English and Chinese URL", () => {
  assert.equal(pageManifest.length, 12);
  const paths = pageManifest.flatMap((page) => [
    localize(page.path, "en"),
    localize(page.path, "zh-cn"),
  ]);
  assert.equal(new Set(paths).size, 24);
});
test("Markdown links resolve through the published manifest", () => {
  assert.equal(
    resolveLink("docs/cli.md", "./clients.md#session-credentials", "en"),
    "/docs/connect/#session-credentials",
  );
  assert.equal(
    resolveLink("docs/cli.md", "./clients.md#session-credentials", "zh-cn"),
    "/zh-cn/docs/connect/#session-credentials",
  );
  assert.match(
    resolveLink("docs/cli.md", "../src/mcp/server.ts", "en"),
    /github.com.*src\/mcp\/server.ts$/,
  );
  assert.throws(() => resolveLink("docs/cli.md", "./does-not-exist.md", "en"));
  assert.equal(
    resolveLink(
      "docs/evaluations.md",
      "../specs/10-product-extraction/evidence/extraction.json",
      "en",
    ),
    "/site-assets/evidence/specs/10-product-extraction/evidence/extraction.json",
  );
});
