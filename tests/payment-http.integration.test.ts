import { env, exports } from "cloudflare:workers";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { expect, it, vi } from "vitest";
import { provisionSession } from "../src/cart/session";

import { createBuyerReview } from "../src/payment/review";
import { purchaseFixture } from "./purchase-fixture";

it("serves a protected local review page and requires same-origin explicit approval", async () => {
  const log = vi.spyOn(console, "info");
  const { session, checkout } = await purchaseFixture();
  const grant = await createBuyerReview(env.DB, checkout.checkout_id);
  const url = `http://localhost/checkout/review/${checkout.checkout_id}`;
  const page = await exports.default.fetch(url, {
    headers: { Host: "localhost" },
  });
  expect(page.status).toBe(200);
  expect(page.headers.get("content-security-policy")).toContain(
    "frame-ancestors 'none'",
  );
  expect(page.headers.get("referrer-policy")).toBe("no-referrer");
  const html = await page.text();
  expect(html).not.toContain(grant.token);
  expect(html).not.toContain("<script>alert(1)</script>");
  expect(html).toContain("textContent");
  expect(html).toContain("join('\\n')");
  const post = (path: string, body: unknown, origin = "http://localhost") =>
    exports.default.fetch(`http://localhost${path}`, {
      method: "POST",
      headers: {
        Host: "localhost",
        Origin: origin,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  const path = `/checkout/review/${checkout.checkout_id}`;
  expect(
    (await post(path, { token: grant.token }, "https://evil.example")).status,
  ).toBe(403);
  const review = await post(path, { token: grant.token });
  expect(await review.json()).toMatchObject({ ok: true, confirmed: false });
  const approve = await post(`${path}/confirm`, {
    token: grant.token,
    snapshot_digest: checkout.snapshot_digest,
    expected_total: 1580,
  });
  expect(await approve.json()).toMatchObject({ ok: true, confirmed: true });
  const unauth = await exports.default.fetch(
    "http://localhost/agent/v1/orders/invented",
    { headers: { Host: "localhost" } },
  );
  expect(unauth.status).toBe(401);
  const returned = await exports.default.fetch(
    "http://localhost/payment/return",
    { headers: { Host: "localhost" } },
  );
  expect(await returned.text()).toContain("get_order");
  const messages = log.mock.calls.map((call) => String(call[0]));
  const text = messages.join("\n");
  for (const value of [
    grant.token,
    session.token,
    "http-payment@example.test",
    "10 Test Road",
    "<script>alert(1)</script>",
  ])
    expect(text).not.toContain(value);
  expect(messages.map((value) => JSON.parse(value))).toContainEqual(
    expect.objectContaining({
      event: "http",
      request_id: approve.headers.get("X-Request-Id"),
      path: "/checkout/review/:id/confirm",
    }),
  );
  log.mockRestore();
});

it("publishes strict payment tools and shared owner-scoped failures", async () => {
  const session = await provisionSession(env.DB);
  const client = new Client({ name: "payment-http-test", version: "1.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL("http://localhost/mcp"), {
      fetch: (input, init) => exports.default.fetch(input, init),
      requestInit: {
        headers: {
          Host: "localhost",
          Authorization: `Bearer ${session.token}`,
        },
      },
    }),
  );
  try {
    const tools = (await client.listTools()).tools;
    expect(tools).toHaveLength(12);
    expect(
      tools.find((t) => t.name === "prepare_payment")?.annotations,
    ).toMatchObject({
      readOnlyHint: false,
      openWorldHint: true,
      idempotentHint: true,
    });
    expect(
      tools.find((t) => t.name === "get_order")?.annotations,
    ).toMatchObject({ readOnlyHint: true });
    const mcp = await client.callTool({
      name: "get_order",
      arguments: { order_id: "11111111-1111-4111-8111-111111111111" },
    });
    const rest = await exports.default.fetch(
      "http://localhost/agent/v1/orders/11111111-1111-4111-8111-111111111111",
      {
        headers: {
          Host: "localhost",
          Authorization: `Bearer ${session.token}`,
        },
      },
    );
    expect(rest.status).toBe(404);
    expect(mcp.structuredContent).toEqual(await rest.json());
    expect(mcp.isError).toBe(true);
    expect(
      await client.callTool({
        name: "prepare_payment",
        arguments: {
          checkout_id: "unknown",
          details_version: 1,
          expected_total: 1580,
          idempotency_key: "tool-payment",
          confirmed: true,
        },
      }),
    ).toMatchObject({ isError: true });
  } finally {
    await client.close();
  }
});
