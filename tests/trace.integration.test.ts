import { env, exports } from "cloudflare:workers";
import { expect, it, vi } from "vitest";
import { createCart, getCart } from "../src/cart/service";
import { provisionSession } from "../src/cart/session";
import { execute } from "../src/catalog/execute";
import { createBuyerReview, readBuyerReview } from "../src/payment/review";
import { requestSpan, traceDatabase } from "../src/telemetry/trace";
import { purchaseFixture } from "./purchase-fixture";

it("continues only valid W3C context and isolates concurrent roots", async () => {
  const header = `00-${"a".repeat(32)}-${"b".repeat(16)}-01`;
  expect(requestSpan(header, "r").trace_id).toBe("a".repeat(32));
  for (const invalid of [
    null,
    "garbage",
    header.toUpperCase(),
    `00-${"0".repeat(32)}-${"b".repeat(16)}-01`,
    header.replace(/^00/, "01"),
  ])
    expect(requestSpan(invalid, "r").trace_id).not.toBe("a".repeat(32));
  const pair = await Promise.all([
    exports.default.fetch("http://localhost/health", {
      headers: { Host: "localhost", traceparent: header },
    }),
    exports.default.fetch("http://localhost/health", {
      headers: { Host: "localhost" },
    }),
  ]);
  expect(pair[0].headers.get("X-Trace-Id")).toBe("a".repeat(32));
  expect(pair[1].headers.get("X-Trace-Id")).not.toBe("a".repeat(32));
});
it("records business errors independently, closes thrown spans and records actual D1 work", async () => {
  const logs = vi.spyOn(console, "info").mockImplementation(() => {});
  try {
    const root = requestSpan(null, "request");
    await execute(root, "get_cart", (s) =>
      getCart({ db: traceDatabase(env.DB, s), session: null, raw: {} }),
    );
    await expect(
      execute(root, "throwing", async () => {
        throw new Error("private-error-marker");
      }),
    ).rejects.toThrow();
    const session = await provisionSession(env.DB);
    await execute(root, "create_cart", (s) =>
      createCart({
        db: traceDatabase(env.DB, s),
        session: session.session_id,
        raw: {},
      }),
    );
    root.finish("success");
    const records = logs.mock.calls
      .map(([v]) => JSON.parse(String(v)))
      .filter((r) => r.event === "span");
    expect(records.some((r) => r.component === "d1")).toBe(true);
    expect(records.find((r) => r.name === "get_cart")).toMatchObject({
      outcome: "error",
      error_code: "unauthenticated",
    });
    expect(records.find((r) => r.name === "throwing")).toMatchObject({
      outcome: "error",
      error_code: "operation_exception",
    });
    expect(new Set(records.map((r) => r.trace_id)).size).toBe(1);
    expect(JSON.stringify(records)).not.toContain("private-error-marker");
  } finally {
    logs.mockRestore();
  }
});
it("does not roll back successful work when a log sink fails", async () => {
  const root = requestSpan(null, "test");
  const log = vi.spyOn(console, "info").mockImplementation(() => {
    throw new Error("sink");
  });
  try {
    expect(() => root.finish("success")).not.toThrow();
    expect(await execute(root, "safe", async () => ({ ok: true }))).toEqual({
      ok: true,
    });
  } finally {
    log.mockRestore();
  }
});

it("records an SDK schema rejection as a failed span even with HTTP 200", async () => {
  const logs = vi.spyOn(console, "info").mockImplementation(() => {});
  try {
    await exports.default.fetch("http://localhost/mcp", {
      method: "POST",
      headers: {
        Host: "localhost",
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "get_cart", arguments: { cart_id: 123 } },
      }),
    });
    const records = logs.mock.calls
      .map(([v]) => JSON.parse(String(v)))
      .filter((r) => r.event === "span");
    expect(
      records.some((r) => r.name === "mcp.rejected" && r.outcome === "error"),
    ).toBe(true);
    expect(records.find((r) => r.name === "http.request")?.outcome).toBe(
      "error",
    );
  } finally {
    logs.mockRestore();
  }
});

it("links an independent buyer-review trace to the checkout origin", async () => {
  const f = await purchaseFixture();
  const origin = requestSpan(null, "checkout");
  await env.DB.prepare(
    "UPDATE checkouts SET origin_trace_id=?,origin_span_id=? WHERE id=?",
  )
    .bind(origin.trace_id, origin.span_id, f.checkout.checkout_id)
    .run();
  const grant = await createBuyerReview(env.DB, f.checkout.checkout_id);
  const review = requestSpan(null, "review");
  const result = await readBuyerReview(
    traceDatabase(env.DB, review),
    f.checkout.checkout_id,
    grant.token,
  );
  expect(result.ok).toBe(true);
  expect(review.links).toContainEqual({
    trace_id: origin.trace_id,
    span_id: origin.span_id,
  });
});

it("redacts caller-controlled product IDs and unknown paths", async () => {
  const logs = vi.spyOn(console, "info").mockImplementation(() => {});
  try {
    for (const path of [
      "/agent/v1/products/private@example.test",
      "/payment/private@example.test",
    ]) {
      await exports.default.fetch("http://localhost" + path, {
        headers: { Host: "localhost" },
      });
    }
    expect(JSON.stringify(logs.mock.calls)).not.toContain(
      "private@example.test",
    );
  } finally {
    logs.mockRestore();
  }
});
