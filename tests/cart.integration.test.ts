import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import { createCart, getCart, setCartItem } from "../src/cart/service";
import { provisionSession, resolveSession } from "../src/cart/session";

it("provisions an identity without an implicit cart and stores only a credential digest", async () => {
  const s = await provisionSession(env.DB);
  expect(await resolveSession(env.DB, `Bearer ${s.token}`)).toBe(s.session_id);
  expect(await resolveSession(env.DB, "Bearer invalid")).toBeNull();
  expect(
    await env.DB.prepare("SELECT count(*) n FROM carts WHERE session_id=?")
      .bind(s.session_id)
      .first("n"),
  ).toBe(0);
  expect(
    JSON.stringify(
      (await env.DB.prepare("SELECT * FROM sessions").all()).results,
    ),
  ).not.toContain(s.token);
});
it("validates package bounds, missing variants and stock before creation", async () => {
  const s = await provisionSession(env.DB);
  for (const quantity of [-1, 0, 1.5, 100])
    expect(
      await createCart({
        db: env.DB,
        session: s.session_id,
        raw: { items: [{ variant_id: "v-0603084459384", quantity }] },
      }),
    ).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  expect(
    await createCart({
      db: env.DB,
      session: s.session_id,
      raw: { items: [{ variant_id: "missing", quantity: 1 }] },
    }),
  ).toMatchObject({ ok: false, error: { code: "resource_not_found" } });
  expect(
    await env.DB.prepare("SELECT COUNT(*) n FROM carts WHERE session_id=?")
      .bind(s.session_id)
      .first("n"),
  ).toBe(0);
});
it("rejects stale concurrent writes, keeps no-op versions and supports zero removal", async () => {
  const s = await provisionSession(env.DB),
    r = await createCart({
      db: env.DB,
      session: s.session_id,
      raw: { items: [{ variant_id: "v-0603084459384", quantity: 2 }] },
    });
  if (!r.ok) throw new Error(r.error.code);
  const raw = {
    cart_id: r.cart.cart_id,
    version: 1,
    variant_id: "v-0603084459384",
    quantity: 2,
  };
  expect(
    await setCartItem({ db: env.DB, session: s.session_id, raw }),
  ).toMatchObject({ ok: true, cart: { version: 1 } });
  const pair = await Promise.all(
    [3, 4].map((quantity) =>
      setCartItem({
        db: env.DB,
        session: s.session_id,
        raw: { ...raw, quantity },
      }),
    ),
  );
  expect(pair.filter((p) => p.ok)).toHaveLength(1);
  expect(pair.filter((p) => !p.ok)).toMatchObject([
    { error: { code: "cart_changed" } },
  ]);
  expect(
    await setCartItem({
      db: env.DB,
      session: s.session_id,
      raw: { ...raw, version: 2, quantity: 0 },
    }),
  ).toMatchObject({ ok: true, cart: { version: 3, items: [] } });
});
it("rolls back dependent item failures and exposes unavailable catalogue facts", async () => {
  const s = await provisionSession(env.DB),
    r = await createCart({ db: env.DB, session: s.session_id, raw: {} });
  if (!r.ok) throw new Error(r.error.code);
  await env.DB.exec(
    "CREATE TRIGGER test_item_failure BEFORE INSERT ON cart_items BEGIN SELECT RAISE(ABORT,'test'); END;",
  );
  try {
    expect(
      await setCartItem({
        db: env.DB,
        session: s.session_id,
        raw: {
          cart_id: r.cart.cart_id,
          version: 1,
          variant_id: "v-0603084459384",
          quantity: 1,
        },
      }),
    ).toMatchObject({ ok: false, error: { code: "storage_unavailable" } });
  } finally {
    await env.DB.exec("DROP TRIGGER test_item_failure");
  }
  expect(
    await getCart({
      db: env.DB,
      session: s.session_id,
      raw: { cart_id: r.cart.cart_id },
    }),
  ).toMatchObject({ ok: true, cart: { version: 1, items: [] } });
});
