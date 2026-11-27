import { env } from "cloudflare:workers";
import { expect, it, vi } from "vitest";
import { createCart } from "../src/cart/service";
import {
  provisionSession,
  resolveSession,
  revokeSession,
} from "../src/cart/session";
import worker from "../src/index";

const origin = "https://shopagent-demo.example";
const makeEnv = (success = true) => ({
  ...env,
  APP_URL: origin,
  REQUEST_LIMITER: { limit: vi.fn(async () => ({ success })) },
});
const request = (
  path: string,
  token?: string,
  headers: Record<string, string> = {},
) =>
  new Request(origin + path, {
    headers: {
      Host: "shopagent-demo.example",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });

it("protects remote catalogue and MCP while exposing bounded health and exact host/origin checks", async () => {
  const config = makeEnv();
  expect(
    (await worker.fetch(request("/agent/v1/products"), config)).status,
  ).toBe(401);
  expect((await worker.fetch(request("/mcp"), config)).status).toBe(401);
  const invitation = await provisionSession(env.DB);
  expect(
    (
      await worker.fetch(
        request("/agent/v1/products", invitation.token),
        config,
      )
    ).status,
  ).toBe(200);
  expect(
    (
      await worker.fetch(
        request("/agent/v1/products", invitation.token, {
          Origin: "https://other.example",
        }),
        config,
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await worker.fetch(
        request("/agent/v1/products", invitation.token, {
          Host: "other.example",
        }),
        config,
      )
    ).status,
  ).toBe(403);
  const health = await worker.fetch(request("/health"), config);
  expect(await health.json()).toMatchObject({
    status: "ok",
    version: expect.any(String),
  });
});

it("rejects remote expired, revoked and unbounded credentials and keeps owners isolated", async () => {
  const config = makeEnv();
  const invitation = await provisionSession(env.DB);
  await env.DB.prepare("UPDATE sessions SET expires_at=NULL WHERE id=?")
    .bind(invitation.session_id)
    .run();
  expect(await resolveSession(env.DB, `Bearer ${invitation.token}`)).toBe(
    invitation.session_id,
  );
  expect(
    (await worker.fetch(request("/agent/v1/cart", invitation.token), config))
      .status,
  ).toBe(401);
  await env.DB.prepare("UPDATE sessions SET expires_at=1 WHERE id=?")
    .bind(invitation.session_id)
    .run();
  expect(
    (await worker.fetch(request("/agent/v1/cart", invitation.token), config))
      .status,
  ).toBe(401);
  const fresh = await provisionSession(env.DB);
  await revokeSession(env.DB, fresh.session_id);
  expect(
    (await worker.fetch(request("/agent/v1/cart", fresh.token), config)).status,
  ).toBe(401);
  const other = await provisionSession(env.DB);
  const created = await createCart({
    db: env.DB,
    session: other.session_id,
    raw: {},
  });
  if (!created.ok) throw new Error(created.error.code);
  const read = await worker.fetch(
    request(`/agent/v1/carts/${created.cart.cart_id}`, other.token),
    config,
  );
  expect(await read.json()).toMatchObject({ ok: true, cart: { items: [] } });
});

it("returns rate-limit guidance and lets signed webhook validation run independently", async () => {
  const config = makeEnv(false);
  const invitation = await provisionSession(env.DB);
  const limited = await worker.fetch(
    request("/agent/v1/products", invitation.token),
    config,
  );
  expect(limited.status).toBe(429);
  expect(limited.headers.get("retry-after")).toBe("60");
  expect(await limited.json()).toMatchObject({
    ok: false,
    error: { code: "RATE_LIMITED" },
  });
  const event = await worker.fetch(
    new Request(origin + "/webhooks/stripe", {
      method: "POST",
      headers: { Host: "shopagent-demo.example" },
      body: "{}",
    }),
    config,
  );
  expect(event.status).toBe(400);
});
