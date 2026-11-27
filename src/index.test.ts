import { exports } from "cloudflare:workers";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => vi.restoreAllMocks());

it("returns 404 for an unknown route (AC-009)", async () => {
  const response = await exports.default.fetch("http://localhost/missing");
  expect(response.status).toBe(404);
});

it("logs request outcome without credentials or payload (AC-013)", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  const response = await exports.default.fetch(
    "http://localhost/missing?secret=query-marker",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer auth-marker",
        Cookie: "session=cookie-marker",
      },
      body: "body-marker",
    },
  );
  expect(response.status).toBe(404);
  expect(
    log.mock.calls.filter(([line]) => JSON.parse(line).event === "http"),
  ).toHaveLength(1);
  const record = JSON.parse(log.mock.calls[0][0]);
  expect(record).toMatchObject({
    method: "POST",
    path: "unknown",
    status: 404,
    error: "not_found",
  });
  expect(record.request_id).toMatch(/^[0-9a-f-]{36}$/);
  expect(record.duration_ms).toBeGreaterThanOrEqual(0);
  expect(JSON.stringify(log.mock.calls)).not.toMatch(
    /query-marker|auth-marker|cookie-marker|body-marker/,
  );
});

it.each<Record<string, string>>([
  { Origin: "https://evil.example" },
  { Host: "evil.example" },
])("rejects an untrusted HTTP source (AC-010, AC-011): %j", async (headers) => {
  const response = await exports.default.fetch("http://localhost/mcp", {
    method: "POST",
    headers: {
      Host: "localhost",
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      ...headers,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
  });
  expect(response.status).toBe(403);
});

it("logs successful and rejected MCP HTTP requests (AC-013)", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  for (const origin of ["http://localhost:6274", "https://evil.example"]) {
    await exports.default.fetch("http://localhost/mcp?secret=query-marker", {
      method: "POST",
      headers: {
        Host: "localhost",
        Origin: origin,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
    });
  }
  expect(
    log.mock.calls.filter(([line]) => JSON.parse(line).event === "http"),
  ).toHaveLength(2);
  expect(
    log.mock.calls
      .map(([line]) => JSON.parse(line))
      .filter((r) => r.event === "http")
      .map((r) => r.status),
  ).toEqual([200, 403]);
  expect(JSON.stringify(log.mock.calls)).not.toContain("query-marker");
});
