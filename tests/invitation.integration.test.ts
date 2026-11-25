import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import {
  provisionSession,
  resolveSession,
  revokeSession,
} from "../src/cart/session";

it("resolves a short-lived invitation and rejects expiry and operator revocation", async () => {
  const invitation = await provisionSession(env.DB);
  const header = `Bearer ${invitation.token}`;
  expect(invitation.expires_at).toBeGreaterThan(Math.floor(Date.now() / 1000));
  expect(await resolveSession(env.DB, header)).toBe(invitation.session_id);
  await env.DB.prepare("UPDATE sessions SET expires_at=? WHERE id=?")
    .bind(Math.floor(Date.now() / 1000) - 1, invitation.session_id)
    .run();
  expect(await resolveSession(env.DB, header)).toBeNull();
  const other = await provisionSession(env.DB);
  expect(await revokeSession(env.DB, other.session_id)).toBe(true);
  expect(await resolveSession(env.DB, `Bearer ${other.token}`)).toBeNull();
});
