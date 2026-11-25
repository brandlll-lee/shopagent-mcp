import { exports } from "cloudflare:workers";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { afterEach, expect, it } from "vitest";
import { version } from "../package.json";

const clients: Client[] = [];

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

it("connects an official client and exposes the empty tool set (AC-003, AC-004)", async () => {
  const client = await connect();
  expect(client.getServerVersion()).toMatchObject({
    name: "shopagent-mcp",
    version,
  });
  expect(client.getServerCapabilities()).toMatchObject({ tools: {} });
  expect(await client.ping()).toEqual({});
  expect(await client.listTools()).toMatchObject({ tools: [] });
});

it("keeps two clients independent across concurrent calls (AC-006)", async () => {
  const pair = await Promise.all([connect(), connect()]);
  const lists = await Promise.all(
    pair.flatMap((client) => [client.listTools(), client.listTools()]),
  );
  expect(lists).toHaveLength(4);
  for (const result of lists) expect(result).toMatchObject({ tools: [] });
  await pair[0].close();
  expect(await pair[1].ping()).toEqual({});
});

it("rejects an unknown tool and remains usable (AC-005)", async () => {
  const client = await connect();
  await expect(
    client.callTool({ name: "missing", arguments: {} }),
  ).rejects.toMatchObject({ code: -32602 });
  expect(await client.listTools()).toMatchObject({ tools: [] });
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
        capabilities: {},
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
