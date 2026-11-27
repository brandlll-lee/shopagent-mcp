import { exports } from "cloudflare:workers";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { CfWorkerJsonSchemaValidator } from "@modelcontextprotocol/client/validators/cf-worker";
import {
  afterEach,
  expect,
  it,
  afterEach as restoreAfterEach,
  vi,
} from "vitest";
import { version } from "../package.json";

const clients: Client[] = [];
const outputValidator = new CfWorkerJsonSchemaValidator();

it("declares business failures in the published output contract", async () => {
  const client = await connect();
  for (const tool of (await client.listTools()).tools) {
    if (!["get_product", "get_order", "get_cart"].includes(tool.name)) continue;
    if (!tool.outputSchema) throw new Error("Output schema is required.");
    const validate = outputValidator.getValidator(tool.outputSchema);
    const result = await client.callTool({
      name: tool.name,
      arguments:
        tool.name === "get_product"
          ? { product: "missing" }
          : tool.name === "get_order"
            ? { order_id: "11111111-1111-4111-8111-111111111111" }
            : { cart_id: "11111111-1111-4111-8111-111111111111" },
    });
    expect(result.isError).toBe(true);
    expect(validate(result.structuredContent).valid).toBe(true);
    expect(validate({ ok: true }).valid).toBe(false);
    expect(validate({ ok: false }).valid).toBe(false);
  }
});
restoreAfterEach(() => vi.restoreAllMocks());

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()));
});

async function connect() {
  const client = new Client({ name: "shopagent-test", version: "1.0.0" });
  clients.push(client);
  await client.connect(
    new StreamableHTTPClientTransport(new URL("http://localhost/mcp"), {
      fetch: (input, init) => exports.default.fetch(input, init),
      requestInit: { headers: { Host: "localhost" } },
    }),
  );
  return client;
}

const toolNames = [
  "search_products",
  "search_products_batch",
  "get_product",
  "create_cart",
  "get_cart",
  "set_cart_item",
  "quote_cart",
  "create_checkout",
  "get_checkout",
  "set_checkout_details",
  "prepare_payment",
  "get_order",
];

it("connects an official client and exposes twelve shopping tools (AC-010)", async () => {
  const client = await connect();
  expect(client.getServerVersion()).toMatchObject({
    name: "shopagent-mcp",
    version,
  });
  expect(client.getServerCapabilities()).toMatchObject({ tools: {} });
  expect(await client.ping()).toEqual({});
  expect((await client.listTools()).tools.map((tool) => tool.name)).toEqual(
    toolNames,
  );
});

it("keeps two clients independent across concurrent calls (AC-006)", async () => {
  const pair = await Promise.all([connect(), connect()]);
  const lists = await Promise.all(
    pair.flatMap((client) => [client.listTools(), client.listTools()]),
  );
  expect(lists).toHaveLength(4);
  for (const result of lists)
    expect(result.tools.map((tool) => tool.name)).toEqual(toolNames);
  await pair[0].close();
  expect(await pair[1].ping()).toEqual({});
});

it("rejects an unknown tool and remains usable (AC-005)", async () => {
  const client = await connect();
  await expect(
    client.callTool({ name: "missing", arguments: {} }),
  ).rejects.toMatchObject({ code: -32602 });
  expect((await client.listTools()).tools.map((tool) => tool.name)).toEqual(
    toolNames,
  );
});

it("returns the same source facts through MCP and REST (AC-012)", async () => {
  const client = await connect();
  const mcp = await client.callTool({
    name: "search_products",
    arguments: { q: "shampoo", in_stock: true },
  });
  const response = await exports.default.fetch(
    "http://localhost/agent/v1/products?q=shampoo&in_stock=true",
    { headers: { Host: "localhost" } },
  );
  expect(response.status).toBe(200);
  expect(mcp.structuredContent).toEqual(await response.json());
  expect(mcp.isError).not.toBe(true);
  const detail = await client.callTool({
    name: "get_product",
    arguments: { product: "OBF-0603084459384" },
  });
  expect(detail.structuredContent).toMatchObject({
    ok: true,
    matched_variant_id: "v-0603084459384",
  });
  const batch = await client.callTool({
    name: "search_products_batch",
    arguments: { queries: [{ category: "soap" }, { q: "shampoo" }] },
  });
  expect(batch.structuredContent).toMatchObject({
    ok: true,
    results: [{ index: 0 }, { index: 1 }],
  });
  const later = await client.callTool({
    name: "search_products",
    arguments: { q: "garnier shampoo", page: 1000 },
  });
  const http = await exports.default.fetch(
    "http://localhost/agent/v1/products?q=garnier%20shampoo&page=1000",
    { headers: { Host: "localhost" } },
  );
  expect(later.structuredContent).toEqual(await http.json());
  expect(later.structuredContent).toMatchObject({
    products: [],
    interpreted_query: { match: "all" },
  });
});

it("publishes read-only contracts and reports domain failure as isError (AC-010, AC-011, AC-014)", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  const client = await connect();
  for (const tool of (await client.listTools()).tools.filter((tool) =>
    ["search_products", "search_products_batch", "get_product"].includes(
      tool.name,
    ),
  )) {
    expect(tool.annotations).toMatchObject({
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    });
    expect(tool.inputSchema).toMatchObject({
      type: "object",
      additionalProperties: false,
    });
    expect(tool.outputSchema).toBeDefined();
  }
  const result = await client.callTool({
    name: "get_product",
    arguments: { product: "missing" },
  });
  expect(result.isError).toBe(true);
  expect(result.structuredContent).toMatchObject({
    ok: false,
    error: { code: "PRODUCT_NOT_FOUND" },
  });
  const records = log.mock.calls.map(([line]) => JSON.parse(line));
  const operation = records.find((r) => r.event === "operation");
  expect(operation).toMatchObject({
    outcome: "error",
    error_code: "PRODUCT_NOT_FOUND",
  });
  expect(
    records.find(
      (r) => r.event === "http" && r.request_id === operation.request_id,
    ),
  ).toMatchObject({ status: 200 });
  expect(
    await client.callTool({
      name: "search_products",
      arguments: { max_price: "ten" },
    }),
  ).toMatchObject({ isError: true });
});

async function post(body: string, headers: Record<string, string> = {}) {
  const response = await exports.default.fetch("http://localhost/mcp", {
    method: "POST",
    headers: {
      Host: "localhost",
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2025-11-25",
      ...headers,
    },
    body,
  });
  const text = await response.text();
  const data = text.startsWith("event:")
    ? text
        .split("\n")
        .find((line) => line.startsWith("data: "))
        ?.slice(6)
    : text;
  if (!data) throw new Error("Missing protocol response");
  return { response, message: JSON.parse(data) };
}

it("supports a 2025-era stateless initialization (AC-003)", async () => {
  const { response, message } = await post(
    JSON.stringify({
      jsonrpc: "2.0",
      id: 70,
      method: "initialize",
      params: {
        protocolVersion: "2025-11-25",
        capabilities: { cart_id: "11111111-1111-4111-8111-111111111111" },
        clientInfo: { name: "legacy-check", version: "1.0.0" },
      },
    }),
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("mcp-session-id")).toBeNull();
  expect(message).toMatchObject({
    id: 70,
    result: {
      protocolVersion: "2025-11-25",
      serverInfo: { name: "shopagent-mcp", version },
    },
  });
});

it("rejects malformed JSON and recovers (AC-007)", async () => {
  const { response, message } = await post("{");
  expect(response.status).toBe(400);
  expect(message).toMatchObject({
    jsonrpc: "2.0",
    id: null,
    error: { code: -32700 },
  });
  expect(await (await connect()).ping()).toEqual({});
});

it("rejects invalid requests and preserves IDs for unknown methods (AC-008)", async () => {
  const invalid = await post(
    JSON.stringify({ jsonrpc: "wrong", id: 71, method: "ping" }),
  );
  expect(invalid.response.status).toBe(400);
  expect(invalid.message.error.code).toBe(-32600);
  const unknown = await post(
    JSON.stringify({ jsonrpc: "2.0", id: 72, method: "missing/method" }),
  );
  expect(unknown.response.status).toBe(200);
  expect(unknown.message).toMatchObject({ id: 72, error: { code: -32601 } });
});

it.each<Record<string, string>>([{}, { Origin: "http://localhost:6274" }])(
  "accepts local and CLI clients (AC-010): %j",
  async (headers) => {
    const { response, message } = await post(
      JSON.stringify({ jsonrpc: "2.0", id: 73, method: "ping" }),
      headers,
    );
    expect(response.status).toBe(200);
    expect(message).toMatchObject({ id: 73, result: {} });
  },
);
