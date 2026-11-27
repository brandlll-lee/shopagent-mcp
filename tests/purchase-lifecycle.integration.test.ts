import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import {
  createCheckout,
  getCheckout,
  setCheckoutDetails,
} from "../src/cart/checkout";
import {
  createCart,
  getCart,
  quoteCart,
  setCartItem,
} from "../src/cart/service";
import { provisionSession } from "../src/cart/session";
import { confirmBuyerReview, createBuyerReview } from "../src/payment/review";

const variant_id = "v-0603084459384";
const details = {
  contact: {
    name: "Test Buyer",
    email: "buyer@example.test",
    phone: "+6500000000",
  },
  delivery: {
    address_line1: "10 Test Road",
    postal_code: "123456",
    unit_number: "#01-01",
  },
};
async function setup() {
  const { session_id } = await provisionSession(env.DB);
  const result = await createCart({
    db: env.DB,
    session: session_id,
    raw: { items: [{ variant_id, quantity: 2 }] },
  });
  if (!result.ok) throw new Error(result.error.code);
  return { session: session_id, cart: result.cart };
}
it("creates separate owned carts and aggregates initial packages", async () => {
  const { session, cart } = await setup();
  const other = await createCart({
    db: env.DB,
    session,
    raw: {
      items: [
        { variant_id, quantity: 1 },
        { variant_id, quantity: 1 },
      ],
    },
  });
  expect(other).toMatchObject({
    ok: true,
    cart: { version: 1, items: [{ quantity: 2 }] },
  });
  if (!other.ok) throw new Error(other.error.code);
  expect(other.cart.cart_id).not.toBe(cart.cart_id);
  const stranger = await provisionSession(env.DB);
  expect(
    await getCart({
      db: env.DB,
      session: stranger.session_id,
      raw: { cart_id: cart.cart_id },
    }),
  ).toMatchObject({ ok: false, error: { code: "resource_not_found" } });
  expect(
    await quoteCart({ db: env.DB, session, raw: { cart_id: cart.cart_id } }),
  ).toMatchObject({ ok: true, quote: { total: 1580, stock_reserved: false } });
});
it("atomically locks a cart and replays its exact purchase before checking current state", async () => {
  const { session, cart } = await setup();
  const raw = {
    cart_id: cart.cart_id,
    version: 1,
    expected_total: 1580,
    idempotency_key: "K001",
    details,
  };
  const [a, b] = await Promise.all([
    createCheckout({ db: env.DB, session, raw }),
    createCheckout({ db: env.DB, session, raw }),
  ]);
  expect(a.ok && b.ok).toBe(true);
  if (!a.ok || !b.ok) throw new Error("Checkout failed");
  expect(a.checkout.checkout_id).toBe(b.checkout.checkout_id);
  expect([a.replayed, b.replayed].sort()).toEqual([false, true]);
  expect(
    await createCheckout({
      db: env.DB,
      session,
      raw: { ...raw, idempotency_key: "K002" },
    }),
  ).toMatchObject({ ok: false, error: { code: "cart_locked" } });
  expect(
    await createCheckout({
      db: env.DB,
      session,
      raw: { ...raw, expected_total: 1590 },
    }),
  ).toMatchObject({ ok: false, error: { code: "idempotency_conflict" } });
  await env.DB.prepare("UPDATE variants SET price=800 WHERE id=?")
    .bind(variant_id)
    .run();
  expect(await createCheckout({ db: env.DB, session, raw })).toMatchObject({
    ok: true,
    replayed: true,
    checkout: { checkout_id: a.checkout.checkout_id },
  });
  expect(
    await env.DB.prepare("SELECT COUNT(*) n FROM checkouts WHERE session_id=?")
      .bind(session)
      .first("n"),
  ).toBe(1);
});
it("allows only one winner when different actions race for a cart", async () => {
  const { session, cart } = await setup();
  const results = await Promise.all(
    ["A", "B"].map((idempotency_key) =>
      createCheckout({
        db: env.DB,
        session,
        raw: {
          cart_id: cart.cart_id,
          version: 1,
          expected_total: 1580,
          idempotency_key,
        },
      }),
    ),
  );
  expect(results.filter((r) => r.ok)).toHaveLength(1);
  expect(results.filter((r) => !r.ok)).toMatchObject([
    { error: { code: "cart_locked" } },
  ]);
});
it("revises details and invalidates old approval without changing creation identity", async () => {
  const { session, cart } = await setup();
  const raw = {
    cart_id: cart.cart_id,
    version: 1,
    expected_total: 1580,
    idempotency_key: "create",
    details,
  };
  const created = await createCheckout({ db: env.DB, session, raw });
  if (!created.ok) throw new Error(created.error.code);
  const checkout_id = created.checkout.checkout_id;
  const grant = await createBuyerReview(env.DB, checkout_id);
  expect(
    await confirmBuyerReview(env.DB, checkout_id, {
      token: grant.token,
      snapshot_digest: created.checkout.snapshot_digest,
      expected_total: 1580,
    }),
  ).toMatchObject({ ok: true });
  const changed = await setCheckoutDetails({
    db: env.DB,
    session,
    raw: {
      checkout_id,
      details_version: 1,
      details: {
        ...details,
        delivery: { ...details.delivery, unit_number: "#02-02" },
      },
    },
  });
  expect(changed).toMatchObject({ ok: true, checkout: { details_version: 2 } });
  expect(
    await env.DB.prepare(
      "SELECT COUNT(*) n FROM buyer_reviews WHERE checkout_id=?",
    )
      .bind(checkout_id)
      .first("n"),
  ).toBe(0);
  expect(await createCheckout({ db: env.DB, session, raw })).toMatchObject({
    ok: true,
    replayed: true,
    checkout: { details_version: 2 },
  });
  expect(
    await setCheckoutDetails({
      db: env.DB,
      session,
      raw: { checkout_id, details_version: 1, details },
    }),
  ).toMatchObject({ ok: false, error: { code: "details_changed" } });
});
it("supersedes a draft only on a real item edit and expires only unpaid drafts", async () => {
  const { session, cart } = await setup();
  const draft = await createCheckout({
    db: env.DB,
    session,
    raw: {
      cart_id: cart.cart_id,
      version: 1,
      expected_total: 1580,
      idempotency_key: "draft",
    },
  });
  if (!draft.ok) throw new Error(draft.error.code);
  expect(draft.checkout).toMatchObject({
    details_version: 0,
    next_action: "NEEDS_DETAILS",
  });
  const input = { cart_id: cart.cart_id, version: 1, variant_id, quantity: 2 };
  expect(await setCartItem({ db: env.DB, session, raw: input })).toMatchObject({
    ok: true,
    cart: { state: "LOCKED", version: 1 },
  });
  expect(
    await setCartItem({ db: env.DB, session, raw: { ...input, quantity: 1 } }),
  ).toMatchObject({
    ok: true,
    cart: { state: "OPEN", version: 2, checkout_id: null },
  });
  expect(
    await getCheckout(env.DB, session, {
      checkout_id: draft.checkout.checkout_id,
    }),
  ).toMatchObject({ ok: true, checkout: { status: "SUPERSEDED" } });
  const next = await createCheckout({
    db: env.DB,
    session,
    raw: {
      cart_id: cart.cart_id,
      version: 2,
      expected_total: 790,
      idempotency_key: "next",
    },
  });
  if (!next.ok) throw new Error(next.error.code);
  await env.DB.prepare("UPDATE checkouts SET expires_at=0 WHERE id=?")
    .bind(next.checkout.checkout_id)
    .run();
  expect(
    await getCart({ db: env.DB, session, raw: { cart_id: cart.cart_id } }),
  ).toMatchObject({ ok: true, cart: { state: "OPEN" } });
});

it("serializes item edits against checkout creation", async () => {
  const { session, cart } = await setup();
  const [draft, edit] = await Promise.all([
    createCheckout({
      db: env.DB,
      session,
      raw: {
        cart_id: cart.cart_id,
        version: 1,
        expected_total: 1580,
        idempotency_key: "race-checkout",
        details,
      },
    }),
    setCartItem({
      db: env.DB,
      session,
      raw: { cart_id: cart.cart_id, version: 1, variant_id, quantity: 1 },
    }),
  ]);
  expect(edit.ok).toBe(true);
  const state = await getCart({
    db: env.DB,
    session,
    raw: { cart_id: cart.cart_id },
  });
  expect(state).toMatchObject({
    ok: true,
    cart: { state: "OPEN", version: 2, items: [{ quantity: 1 }] },
  });
  if (draft.ok)
    expect(
      await getCheckout(env.DB, session, {
        checkout_id: draft.checkout.checkout_id,
      }),
    ).toMatchObject({ ok: true, checkout: { status: "SUPERSEDED" } });
  else expect(draft.error.code).toBe("cart_changed");
});
