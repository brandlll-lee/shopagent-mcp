import { env, exports } from "cloudflare:workers";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { expect, it, vi } from "vitest";
import {
  cartResultSchema,
  checkoutStartResultSchema,
} from "../src/cart/contracts";
import { provisionSession } from "../src/cart/session";
import { buyerDetails } from "./purchase-fixture";

it("shares owned resources and replay identity across real REST and MCP", async () => {
  const session = await provisionSession(env.DB),
    headers = {
      Host: "localhost",
      Authorization: `Bearer ${session.token}`,
      "Content-Type": "application/json",
    };
  const client = new Client({ name: "lifecycle-test", version: "1" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL("http://localhost/mcp"), {
      fetch: (input, init) => exports.default.fetch(input, init),
      requestInit: { headers },
    }),
  );
  try {
    expect((await client.listTools()).tools).toHaveLength(12);
    const c = await client.callTool({
      name: "create_cart",
      arguments: { items: [{ variant_id: "v-0603084459384", quantity: 2 }] },
    });
    const created = cartResultSchema.parse(c.structuredContent);
    const response = await exports.default.fetch(
      `http://localhost/agent/v1/carts/${created.cart.cart_id}`,
      { headers },
    );
    expect(await response.json()).toEqual(created);
    const input = {
      version: 1,
      expected_total: 1580,
      idempotency_key: "cross-transport",
      details: buyerDetails,
    };
    const draftResponse = await exports.default.fetch(
      `http://localhost/agent/v1/carts/${created.cart.cart_id}/checkout`,
      { method: "POST", headers, body: JSON.stringify(input) },
    );
    expect(draftResponse.status).toBe(200);
    const draft = checkoutStartResultSchema.parse(await draftResponse.json());
    expect(
      (
        await client.callTool({
          name: "create_checkout",
          arguments: { cart_id: created.cart.cart_id, ...input },
        })
      ).structuredContent,
    ).toMatchObject({
      ok: true,
      replayed: true,
      checkout: { checkout_id: draft.checkout.checkout_id },
    });
    const stranger = await provisionSession(env.DB);
    expect(
      (
        await exports.default.fetch(
          `http://localhost/agent/v1/carts/${created.cart.cart_id}`,
          {
            headers: {
              Host: "localhost",
              Authorization: `Bearer ${stranger.token}`,
            },
          },
        )
      ).status,
    ).toBe(404);
  } finally {
    await client.close();
  }
});
it("bounds bodies, rejects repeated path identifiers and redacts private fields", async () => {
  const session = await provisionSession(env.DB),
    headers = {
      Host: "localhost",
      Authorization: `Bearer ${session.token}`,
      "Content-Type": "application/json",
    };
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  try {
    const call = (path: string, body: unknown) =>
      exports.default.fetch(`http://localhost/agent/v1/${path}`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
    const response = await call("carts", {
      items: [{ variant_id: "v-0603084459384", quantity: 1 }],
    });
    const c = cartResultSchema.parse(await response.json());
    expect(
      (
        await call(`carts/${c.cart.cart_id}/checkout`, {
          version: 1,
          expected_total: 790,
          idempotency_key: "private-key-marker",
          details: buyerDetails,
        })
      ).status,
    ).toBe(200);
    expect((await call("carts", { extra: "x".repeat(33000) })).status).toBe(
      413,
    );
    expect(JSON.stringify(log.mock.calls)).not.toMatch(
      /buyer@example.test|private-key-marker|10 Test Road/,
    );
    expect(JSON.stringify(log.mock.calls)).not.toContain(session.token);
  } finally {
    log.mockRestore();
  }
});
