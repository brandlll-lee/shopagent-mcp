import { env, exports } from "cloudflare:workers";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { afterEach, expect, it, vi } from "vitest";
import { provisionSession } from "../src/cart/session";

afterEach(() => vi.restoreAllMocks());

it("shares authenticated cart and checkout outcomes across REST and real MCP HTTP", async () => {
  const session = await provisionSession(env.DB);
  const client = new Client({ name: "cart-test", version: "1.0.0" });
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
    expect((await client.listTools()).tools).toHaveLength(10);
    const changed = await client.callTool({
      name: "set_cart_item",
      arguments: {
        variant_id: "v-0603084459384",
        quantity: 2,
        expected_version: 0,
      },
    });
    expect(changed.isError).not.toBe(true);
    const response = await exports.default.fetch(
      "http://localhost/agent/v1/cart",
      {
        headers: {
          Host: "localhost",
          Authorization: `Bearer ${session.token}`,
        },
      },
    );
    expect(response.status).toBe(200);
    expect(changed.structuredContent).toEqual(await response.json());
    expect(
      await client.callTool({
        name: "start_checkout",
        arguments: { expected_version: 1, idempotency_key: "need-contact" },
      }),
    ).toMatchObject({
      isError: true,
      structuredContent: { error: { code: "CHECKOUT_FIELDS_REQUIRED" } },
    });
    const unauth = await exports.default.fetch(
      "http://localhost/agent/v1/cart",
      { headers: { Host: "localhost" } },
    );
    expect(unauth.status).toBe(401);
    const prepared = await client.callTool({
      name: "start_checkout",
      arguments: {
        expected_version: 1,
        idempotency_key: "http-proposal",
        contact: { recipient_name: "HTTP Shopper", email: "http@example.test" },
        address: {
          line1: "10 HTTP Road",
          city: "Singapore",
          country_code: "SG",
          postal_code: "123456",
        },
      },
    });
    const proposal = prepared.structuredContent as {
      ok: true;
      checkout: { id: string };
    };
    expect(proposal.ok).toBe(true);
    expect(
      await client.callTool({
        name: "get_checkout",
        arguments: { checkout_id: proposal.checkout.id },
      }),
    ).toMatchObject({
      structuredContent: { ok: true, checkout: { id: proposal.checkout.id } },
    });
    const other = await provisionSession(env.DB);
    const forbidden = await exports.default.fetch(
      `http://localhost/agent/v1/checkouts/${proposal.checkout.id}`,
      {
        headers: { Host: "localhost", Authorization: `Bearer ${other.token}` },
      },
    );
    expect(forbidden.status).toBe(404);
    const removed = await client.callTool({
      name: "remove_cart_item",
      arguments: { variant_id: "v-0603084459384", expected_version: 1 },
    });
    expect(removed.structuredContent).toMatchObject({
      ok: true,
      cart: { version: 2, items: [] },
    });
    const badClient = new Client({ name: "credential-test", version: "1.0.0" });
    await badClient.connect(
      new StreamableHTTPClientTransport(new URL("http://localhost/mcp"), {
        fetch: (input, init) => exports.default.fetch(input, init),
        requestInit: {
          headers: { Host: "localhost", Authorization: "Bearer invented" },
        },
      }),
    );
    try {
      expect(
        await badClient.callTool({ name: "get_cart", arguments: {} }),
      ).toMatchObject({
        isError: true,
        structuredContent: { error: { code: "UNAUTHENTICATED" } },
      });
    } finally {
      await badClient.close();
    }
  } finally {
    await client.close();
  }
});

it("bounds REST bodies and keeps personal data and keys out of execution logs", async () => {
  const session = await provisionSession(env.DB);
  const headers = {
    Host: "localhost",
    Authorization: `Bearer ${session.token}`,
    "Content-Type": "application/json",
  };
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  const call = (path: string, method: string, body: unknown) =>
    exports.default.fetch(`http://localhost/agent/v1/${path}`, {
      method,
      headers,
      body: JSON.stringify(body),
    });
  expect(
    (
      await call("cart/items/v-0603084459384", "PUT", {
        quantity: 2,
        expected_version: 0,
      })
    ).status,
  ).toBe(200);
  const request = {
    expected_version: 1,
    idempotency_key: "private-key-marker",
    contact: {
      recipient_name: "Private Name Marker",
      email: "private-marker@example.test",
    },
    address: {
      line1: "Private Address Marker",
      city: "Singapore",
      country_code: "SG",
      postal_code: "654321",
    },
  };
  expect((await call("checkouts", "POST", request)).status).toBe(200);
  expect((await call("checkouts", "POST", request)).status).toBe(200);
  expect(
    (await call("checkouts", "POST", { ...request, extra: "x".repeat(33000) }))
      .status,
  ).toBe(413);
  expect(JSON.stringify(log.mock.calls)).not.toMatch(
    /Private Name Marker|private-marker|Private Address Marker|654321|private-key-marker/,
  );
  expect(JSON.stringify(log.mock.calls)).not.toContain(session.token);
  const records = log.mock.calls.map(([line]) => JSON.parse(line));
  const replay = records.find(
    (r) => r.event === "operation" && r.replayed === true,
  );
  expect(replay).toMatchObject({ tool: "start_checkout", outcome: "success" });
  expect(
    records.some(
      (r) => r.event === "http" && r.request_id === replay.request_id,
    ),
  ).toBe(true);
});
