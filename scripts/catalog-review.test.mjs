import assert from "node:assert/strict";
import test from "node:test";
import { reviewHtml } from "./catalog-review.mjs";

test("reference review excludes model candidates and escapes script markup", () => {
  const html = reviewHtml({
    dataset: {
      records: [
        { code: "fixture", product_name: "</script><script>alert(1)</script>" },
      ],
    },
    mode: "reference",
    candidates: { fixture: { candidate: "hidden-model-answer" } },
  });
  assert.equal(html.includes("hidden-model-answer"), false);
  assert.equal(html.includes("</script><script>alert(1)"), false);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /source_digest/);
});
