import { env, exports } from "cloudflare:workers";
import { expect, it, vi } from "vitest";
import { provisionSession } from "../src/cart/session";
import { setCartItem } from "../src/cart/service";
import { startCheckout } from "../src/cart/checkout";
import { createBuyerReview } from "../src/payment/review";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";

it("serves a protected local review page and requires same-origin explicit approval", async () => {
  const log = vi.spyOn(console, "info");
  const session = await provisionSession(env.DB);
  await setCartItem(env.DB, session.session_id, {
    variant_id: "v-0603084459384",
    quantity: 2,
    expected_version: 0,
  });
  const c = await startCheckout(env.DB, session.session_id, {
    expected_version: 1,
    idempotency_key: "http-payment",
    contact: {
      recipient_name: "<script>alert(1)</script>",
      email: "http-payment@example.test",
    },
    address: {
      line1: "10 Test Road",
      city: "Singapore",
      country_code: "SG",
      postal_code: "123456",
    },
  });
  if (!c.ok) throw new Error(c.error.code);
  const grant = await createBuyerReview(env.DB, c.checkout.id);
  const url = `http://localhost/checkout/review/${c.checkout.id}`;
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
  const path = `/checkout/review/${c.checkout.id}`;
  expect(
    (await post(path, { token: grant.token }, "https://evil.example")).status,
  ).toBe(403);
  const review = await post(path, { token: grant.token });
  expect(await review.json()).toMatchObject({ ok: true, confirmed: false });
  const approve = await post(`${path}/confirm`, {
    token: grant.token,
    snapshot_digest: c.checkout.snapshot_digest,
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
    expect(tools).toHaveLength(10);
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
      arguments: { order_id: "inaccessible" },
    });
    const rest = await exports.default.fetch(
      "http://localhost/agent/v1/orders/inaccessible",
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
          snapshot_digest: "a".repeat(64),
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
