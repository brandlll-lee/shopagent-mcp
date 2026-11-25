import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import { provisionSession } from "../src/cart/session";
import { getCart, setCartItem } from "../src/cart/service";
import { startCheckout, getCheckout } from "../src/cart/checkout";

const details = {
  contact: { recipient_name: "Test Shopper", email: "shopper@example.test" },
  address: {
    line1: "10 Test Road",
    city: "Singapore",
    country_code: "SG",
    postal_code: "123456",
  },
};

it("preserves carts and checkout replay records across catalogue seed loading", async () => {
  const { session_id } = await provisionSession(env.DB);
  await setCartItem(env.DB, session_id, {
    variant_id: "v-0603084459384",
    quantity: 1,
    expected_version: 0,
  });
  const input = {
    expected_version: 1,
    idempotency_key: "seed-persistence",
    ...details,
  };
  const first = await startCheckout(env.DB, session_id, input);
  if (!first.ok) throw new Error(first.error.code);
  const queries = (env as typeof env & { TEST_SEED: string[] }).TEST_SEED;
  await env.DB.batch(queries.map((q) => env.DB.prepare(q)));
  expect(await getCart(env.DB, session_id, {})).toMatchObject({
    ok: true,
    cart: { version: 1, items: [{ quantity: 1 }] },
  });
  expect(await startCheckout(env.DB, session_id, input)).toMatchObject({
    ok: true,
    replayed: true,
    checkout: { id: first.checkout.id, validity: "CURRENT" },
  });
});

it("validates required details and prepares an accurate owned proposal", async () => {
  const a = await provisionSession(env.DB);
  const b = await provisionSession(env.DB);
  expect(
    await startCheckout(env.DB, a.session_id, {
      expected_version: 0,
      idempotency_key: "empty-action",
      ...details,
    }),
  ).toMatchObject({ ok: false, error: { code: "EMPTY_CART" } });
  await setCartItem(env.DB, a.session_id, {
    variant_id: "v-0603084459384",
    quantity: 2,
    expected_version: 0,
  });
  expect(
    await startCheckout(env.DB, a.session_id, {
      expected_version: 1,
      idempotency_key: "missing-fields",
    }),
  ).toMatchObject({
    ok: false,
    error: {
      code: "CHECKOUT_FIELDS_REQUIRED",
      fields: expect.arrayContaining([
        "contact.recipient_name",
        "address.line1",
      ]),
    },
  });
  const result = await startCheckout(env.DB, a.session_id, {
    expected_version: 1,
    idempotency_key: "first-proposal",
    ...details,
  });
  expect(result).toMatchObject({
    ok: true,
    replayed: false,
    checkout: {
      state: "AWAITING_USER_CONFIRMATION",
      validity: "CURRENT",
      cart_version: 1,
      cart: {
        merchandise_subtotal: 1580,
        payable_total: null,
        items: [{ quantity: 2 }],
      },
      ...details,
    },
  });
  if (!result.ok) throw new Error(result.error.code);
  expect(
    await getCheckout(env.DB, b.session_id, {
      checkout_id: result.checkout.id,
    }),
  ).toMatchObject({ ok: false, error: { code: "RESOURCE_NOT_FOUND" } });
  expect(
    await getCheckout(env.DB, a.session_id, {
      checkout_id: result.checkout.id,
    }),
  ).toEqual({ ok: true, checkout: result.checkout });
  expect(await getCart(env.DB, b.session_id, {})).toMatchObject({
    ok: true,
    cart: { items: [], version: 0 },
  });
});

it("replays uncertain and concurrent preparation once, before stale-version rejection", async () => {
  const { session_id } = await provisionSession(env.DB);
  await setCartItem(env.DB, session_id, {
    variant_id: "v-0603084459384",
    quantity: 2,
    expected_version: 0,
  });
  const input = {
    expected_version: 1,
    idempotency_key: "one-action-only",
    ...details,
  };
  const [a, b] = await Promise.all([
    startCheckout(env.DB, session_id, input),
    startCheckout(env.DB, session_id, input),
  ]);
  expect(a.ok && b.ok).toBe(true);
  if (!a.ok || !b.ok) throw new Error("Expected two successful responses");
  expect(a.checkout.id).toBe(b.checkout.id);
  expect([a.replayed, b.replayed].sort()).toEqual([false, true]);
  expect(
    await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM checkouts WHERE session_id=?",
    )
      .bind(session_id)
      .first("n"),
  ).toBe(1);
  await setCartItem(env.DB, session_id, {
    variant_id: "v-0603084459384",
    quantity: 3,
    expected_version: 1,
  });
  const retry = await startCheckout(env.DB, session_id, input);
  expect(retry).toMatchObject({
    ok: true,
    replayed: true,
    checkout: {
      id: a.checkout.id,
      validity: "STALE",
      cart: { items: [{ quantity: 2 }] },
    },
  });
  expect(
    await startCheckout(env.DB, session_id, { ...input, expected_version: 2 }),
  ).toMatchObject({ ok: false, error: { code: "IDEMPOTENCY_CONFLICT" } });
});

it("revalidates catalogue facts and preserves the stored proposal", async () => {
  const { session_id } = await provisionSession(env.DB);
  await setCartItem(env.DB, session_id, {
    variant_id: "v-0603084459384",
    quantity: 2,
    expected_version: 0,
  });
  const input = {
    expected_version: 1,
    idempotency_key: "catalogue-change",
    ...details,
  };
  const first = await startCheckout(env.DB, session_id, input);
  if (!first.ok) throw new Error(first.error.code);
  await env.DB.prepare("UPDATE variants SET price=800 WHERE id=?")
    .bind("v-0603084459384")
    .run();
  expect(
    await getCheckout(env.DB, session_id, { checkout_id: first.checkout.id }),
  ).toMatchObject({
    ok: true,
    checkout: {
      validity: "STALE",
      snapshot_digest: first.checkout.snapshot_digest,
      cart: { merchandise_subtotal: 1580 },
    },
  });
  expect(
    await startCheckout(env.DB, session_id, {
      ...input,
      idempotency_key: "fresh-price-proposal",
    }),
  ).toMatchObject({
    ok: true,
    checkout: { cart: { merchandise_subtotal: 1600 } },
  });
  await env.DB.prepare("UPDATE variants SET stock=0 WHERE id=?")
    .bind("v-0603084459384")
    .run();
  expect(
    await startCheckout(env.DB, session_id, {
      ...input,
      idempotency_key: "fresh-stock-proposal",
    }),
  ).toMatchObject({ ok: false, error: { code: "QUANTITY_UNAVAILABLE" } });
});
