import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import { provisionSession, resolveSession } from "../src/cart/session";
import { getCart, setCartItem, removeCartItem } from "../src/cart/service";

it("resolves opaque bearer credentials and isolates fresh carts", async () => {
  const a = await provisionSession(env.DB);
  const b = await provisionSession(env.DB);
  expect(await resolveSession(env.DB, `Bearer ${a.token}`)).toBe(a.session_id);
  expect(await resolveSession(env.DB, "Bearer invented")).toBeNull();
  expect(await resolveSession(env.DB, null)).toBeNull();
  expect(await getCart(env.DB, null, {})).toMatchObject({
    ok: false,
    error: { code: "UNAUTHENTICATED" },
  });
  expect(await getCart(env.DB, a.session_id, {})).toMatchObject({
    ok: true,
    cart: { version: 0, items: [], merchandise_subtotal: 0 },
  });
  expect(a.session_id).not.toBe(b.session_id);
  const stored = JSON.stringify(
    (await env.DB.prepare("SELECT * FROM sessions").all()).results,
  );
  expect(stored).not.toContain(a.token);
  expect(stored).not.toContain(b.token);
});

it("rolls back the cart version when a dependent item write fails", async () => {
  const { session_id } = await provisionSession(env.DB);
  await env.DB.exec(
    "CREATE TRIGGER cart_write_failure BEFORE INSERT ON cart_items BEGIN SELECT RAISE(ABORT,'controlled test write failure'); END;",
  );
  try {
    expect(
      await setCartItem(env.DB, session_id, {
        variant_id: "v-0603084459384",
        quantity: 2,
        expected_version: 0,
      }),
    ).toMatchObject({ ok: false, error: { code: "STORAGE_UNAVAILABLE" } });
    expect(await getCart(env.DB, session_id, {})).toMatchObject({
      ok: true,
      cart: { version: 0, items: [] },
    });
  } finally {
    await env.DB.exec("DROP TRIGGER cart_write_failure");
  }
});

it("reports missing catalogue items and enforces fifty cart lines", async () => {
  const { session_id } = await provisionSession(env.DB);
  await env.DB.prepare("INSERT INTO cart_items VALUES (?,?,?)")
    .bind(session_id, "removed-variant", 1)
    .run();
  expect(await getCart(env.DB, session_id, {})).toMatchObject({
    ok: true,
    cart: {
      merchandise_subtotal: null,
      issues: [{ variant_id: "removed-variant", code: "RESOURCE_NOT_FOUND" }],
    },
  });
  await env.DB.prepare("DELETE FROM cart_items WHERE session_id=?")
    .bind(session_id)
    .run();
  await env.DB.prepare(`WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<50)
    INSERT INTO cart_items SELECT ?,printf('fixture-%d',i),1 FROM n`)
    .bind(session_id)
    .run();
  expect(
    await setCartItem(env.DB, session_id, {
      variant_id: "v-0603084459384",
      quantity: 1,
      expected_version: 0,
    }),
  ).toMatchObject({ ok: false, error: { code: "CART_LIMIT" } });
});

it("sets absolute package quantities and rejects stale concurrent changes", async () => {
  const { session_id } = await provisionSession(env.DB);
  const variant_id = "v-0603084459384";
  const a = await setCartItem(env.DB, session_id, {
    variant_id,
    quantity: 2,
    expected_version: 0,
  });
  expect(a).toMatchObject({
    ok: true,
    cart: {
      version: 1,
      merchandise_subtotal: 1580,
      items: [{ quantity: 2, unit_price: 790, line_total: 1580 }],
    },
  });
  expect(
    await setCartItem(env.DB, session_id, {
      variant_id,
      quantity: 2,
      expected_version: 0,
    }),
  ).toMatchObject({ ok: false, error: { code: "VERSION_CONFLICT" } });
  expect(
    await setCartItem(env.DB, session_id, {
      variant_id,
      quantity: 2,
      expected_version: 1,
    }),
  ).toMatchObject({ ok: true, cart: { version: 1, items: [{ quantity: 2 }] } });
  const pair = await Promise.all(
    [3, 4].map((quantity) =>
      setCartItem(env.DB, session_id, {
        variant_id,
        quantity,
        expected_version: 1,
      }),
    ),
  );
  expect(pair.filter((r) => r.ok)).toHaveLength(1);
  expect(pair.filter((r) => !r.ok)).toMatchObject([
    { error: { code: "VERSION_CONFLICT" } },
  ]);
  expect(
    await removeCartItem(env.DB, session_id, {
      variant_id,
      expected_version: 2,
    }),
  ).toMatchObject({
    ok: true,
    cart: { version: 3, items: [], merchandise_subtotal: 0 },
  });
});

it("blocks unknown variants, unavailable quantities and unsafe money", async () => {
  const { session_id } = await provisionSession(env.DB);
  expect(
    await setCartItem(env.DB, session_id, {
      variant_id: "invented",
      quantity: 1,
      expected_version: 0,
    }),
  ).toMatchObject({ ok: false, error: { code: "RESOURCE_NOT_FOUND" } });
  expect(
    await setCartItem(env.DB, session_id, {
      variant_id: "v-0603084459384",
      quantity: 999,
      expected_version: 0,
    }),
  ).toMatchObject({ ok: false, error: { code: "QUANTITY_UNAVAILABLE" } });
  for (const quantity of [0, -1, 1.5])
    expect(
      await setCartItem(env.DB, session_id, {
        variant_id: "v-0603084459384",
        quantity,
        expected_version: 0,
      }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
  await env.DB.prepare(
    "UPDATE variants SET stock=1000000000,price=1000000000 WHERE id=?",
  )
    .bind("v-0603084459384")
    .run();
  expect(
    await setCartItem(env.DB, session_id, {
      variant_id: "v-0603084459384",
      quantity: 1000000000,
      expected_version: 0,
    }),
  ).toMatchObject({ ok: false, error: { code: "MONEY_LIMIT" } });
  expect(await getCart(env.DB, session_id, {})).toMatchObject({
    ok: true,
    cart: { version: 0, items: [] },
  });
});
