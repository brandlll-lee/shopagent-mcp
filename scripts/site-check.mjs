import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  writeFile,
} from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import {
  pageManifest,
  publicEvidence,
  sourceFor,
} from "../site/lib/manifest.mjs";

const root = resolve("site/dist");
async function files(path) {
  return (
    await Promise.all(
      (
        await readdir(path, { withFileTypes: true })
      ).map((entry) =>
        entry.isDirectory()
          ? files(resolve(path, entry.name))
          : resolve(path, entry.name),
      ),
    )
  ).flat();
}
export function validateManifest(pages) {
  assert.equal(
    new Set(pages.map((p) => p.path)).size,
    pages.length,
    "Duplicate page path",
  );
  for (const page of pages)
    assert.match(page.path, /^\/docs\/(?:[a-z-]+\/)?$/, "Reserved page path");
}
export function searchDocument(html) {
  const text = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
  return text.trim();
}
export async function checkSite() {
  validateManifest(pageManifest);
  for (const item of publicEvidence) {
    const target = resolve(root, `.${item.path}`);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(item.source, target);
  }
  const evidence = JSON.parse(
    await readFile(
      "specs/10-product-extraction/evidence/extraction.json",
      "utf8",
    ),
  );
  const scores = Object.values(evidence.splits).map((split) => split.final);
  const records = scores.reduce((total, score) => total + score.records, 0);
  const packageCorrect = scores.reduce(
    (total, score) => total + score.fields.package.correct,
    0,
  );
  const exactCorrect = scores.reduce(
    (total, score) => total + score.exact_records,
    0,
  );
  for (const source of [
    "docs/evaluations.md",
    "docs/zh-cn/evaluations.md",
    "docs/zh-cn/product-extraction.md",
  ]) {
    const text = await readFile(source, "utf8");
    assert.ok(
      text.includes(`${packageCorrect}/${records}`) &&
        text.includes(`${exactCorrect}/${records}`),
      `Outdated evaluation result: ${source}`,
    );
  }
  assert.equal(evidence.independent_human_review, false);
  assert.deepEqual(evidence.review_method, ["ai_assisted"]);
  for (const locale of ["en", "zh-cn"])
    for (const page of pageManifest)
      assert.ok(existsSync(sourceFor(page, locale)), sourceFor(page, locale));
  const all = await files(root),
    htmlFiles = all.filter((f) => f.endsWith(".html")),
    ids = new Map(),
    documents = new Map();
  assert.equal(
    htmlFiles.length,
    51,
    "Expected both homes, 24 guides, 24 tool pages, and the 404 page",
  );
  for (const file of htmlFiles) {
    const html = await readFile(file, "utf8");
    documents.set(file, html);
    const list = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(
      new Set(list).size,
      list.length,
      `Duplicate fragment: ${file}`,
    );
    ids.set(file, new Set(list));
  }
  const index = [];
  for (const [file, html] of documents) {
    const path =
      "/" +
      relative(root, file)
        .replaceAll("\\", "/")
        .replace(/index\.html$/, "");
    assert.ok(
      path === "/404.html" ||
        path === "/" ||
        path.startsWith("/docs/") ||
        path.startsWith("/zh-cn/"),
      `Reserved asset route ${path}`,
    );
    for (const match of html.matchAll(/(?:href|src)="([^"<>]+)"/g)) {
      const href = match[1].replaceAll("&amp;", "&");
      if (
        /^(https?:|mailto:|data:)/.test(href) ||
        href === "/llms.txt" ||
        href === "/products.json"
      )
        continue;
      const url = new URL(href, `https://site.test${path}`);
      let target = resolve(root, `.${decodeURIComponent(url.pathname)}`);
      if (url.pathname.endsWith("/")) target = resolve(target, "index.html");
      assert.ok(existsSync(target), `Broken asset link: ${path} -> ${href}`);
      if (url.hash && ids.has(target))
        assert.ok(
          ids.get(target).has(decodeURIComponent(url.hash.slice(1))),
          `Broken fragment: ${path} -> ${href}`,
        );
    }
    if (!path.includes("/docs/")) continue;
    const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] || "";
    const title = searchDocument(
      main.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] || "",
    );
    const locale = path.startsWith("/zh-cn/") ? "zh-cn" : "en";
    index.push({ url: path, title, locale, text: searchDocument(main) });
    for (const heading of main.matchAll(
      /<h[23]\b[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/h[23]>/g,
    ))
      index.push({
        url: `${path}#${heading[1]}`,
        title: `${title} · ${searchDocument(heading[2])}`,
        locale,
        text: searchDocument(main),
      });
  }
  await writeFile(
    resolve(root, "site-assets/search.json"),
    JSON.stringify(index),
  );
  console.log(
    `Site verified: ${htmlFiles.length} pages, ${index.length} search entries.`,
  );
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) ===
    resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"))
)
  await checkSite();
