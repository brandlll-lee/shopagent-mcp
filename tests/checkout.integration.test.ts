import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import { createCheckout, getCheckout } from "../src/cart/checkout";
import { purchaseFixture } from "./purchase-fixture";

it("preserves checkout identity and frozen facts across catalogue refresh", async () => {
  const f = await purchaseFixture();
  await env.DB.prepare("UPDATE variants SET price=800 WHERE id=?")
    .bind("v-0603084459384")
    .run();
  expect(
    await getCheckout(env.DB, f.session.session_id, {
      checkout_id: f.checkout.checkout_id,
    }),
  ).toMatchObject({
    ok: true,
    checkout: { validity: "STALE", quote: { total: 1580 } },
  });
});
it("rejects invented totals, foreign cart IDs and unknown fields", async () => {
  const f = await purchaseFixture();
  expect(
    await createCheckout({
      db: env.DB,
      session: f.session.session_id,
      raw: {
        cart_id: f.cart.cart_id,
        version: 1,
        expected_total: 1,
        idempotency_key: "different",
      },
    }),
  ).toMatchObject({ ok: false, error: { code: "cart_locked" } });
  expect(
    await createCheckout({
      db: env.DB,
      session: f.session.session_id,
      raw: {
        cart_id: f.cart.cart_id,
        version: 1,
        expected_total: 1580,
        idempotency_key: "x",
        unexpected: true,
      },
    }),
  ).toMatchObject({ ok: false, error: { code: "invalid_input" } });
});
