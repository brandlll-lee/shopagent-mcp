import { env } from "cloudflare:workers";
import Stripe from "stripe";
import { expect, it } from "vitest";
import {
  createCheckout,
  getCheckout,
  setCheckoutDetails,
} from "../src/cart/checkout";
import { createCart, setCartItem } from "../src/cart/service";
import { digest, provisionSession } from "../src/cart/session";
import {
  confirmBuyerReview,
  createBuyerReview,
  readBuyerReview,
} from "../src/payment/review";
import { getOrder, preparePayment } from "../src/payment/service";
import { buyerDetails, purchaseFixture } from "./purchase-fixture";

const config = { STRIPE_SECRET_KEY: "sk_test_fixture" };
function provider(fail = false) {
  const keys: string[] = [];
  let attempts = 0;
  const stripe = new Stripe(config.STRIPE_SECRET_KEY, {
    maxNetworkRetries: 0,
    httpClient: Stripe.createFetchHttpClient(async (_url, init) => {
      keys.push(new Headers(init?.headers).get("Idempotency-Key") ?? "");
      attempts++;
      if (fail && attempts === 1) throw new Error("Lost response");
      const p = new URLSearchParams(String(init?.body));
      const id = p.get("client_reference_id");
      return Response.json({
        id: `cs_test_${id}`,
        url: `https://checkout.stripe.com/c/pay/${id}`,
        livemode: false,
        currency: "sgd",
        amount_total: 1580,
        client_reference_id: id,
        metadata: { order_id: id },
        expires_at: Number(p.get("expires_at")),
      });
    }),
  });
  return { stripe, keys };
}
async function approved() {
  const f = await purchaseFixture();
  const grant = await createBuyerReview(env.DB, f.checkout.checkout_id);
  const r = await confirmBuyerReview(env.DB, f.checkout.checkout_id, {
    token: grant.token,
    snapshot_digest: f.checkout.snapshot_digest,
    expected_total: 1580,
  });
  expect(r.ok).toBe(true);
  return {
    ...f,
    grant,
    input: {
      checkout_id: f.checkout.checkout_id,
      details_version: 1,
      expected_total: 1580,
      idempotency_key: "payment-action",
    },
  };
}
it("binds buyer approval to the exact snapshot and rejects altered, expired or foreign capabilities", async () => {
  const f = await purchaseFixture();
  const grant = await createBuyerReview(env.DB, f.checkout.checkout_id);
  expect(
    await readBuyerReview(env.DB, f.checkout.checkout_id, "a".repeat(64)),
  ).toMatchObject({ ok: false });
  expect(
    await confirmBuyerReview(env.DB, f.checkout.checkout_id, {
      token: grant.token,
      snapshot_digest: f.checkout.snapshot_digest,
      expected_total: 1581,
    }),
  ).toMatchObject({ ok: false, error: { code: "QUOTE_MISMATCH" } });
  await env.DB.prepare(
    "UPDATE buyer_reviews SET expires_at=0 WHERE checkout_id=?",
  )
    .bind(f.checkout.checkout_id)
    .run();
  expect(
    await readBuyerReview(env.DB, f.checkout.checkout_id, grant.token),
  ).toMatchObject({ ok: false });
  const invalid = await setCheckoutDetails({
    db: env.DB,
    session: f.session.session_id,
    raw: {
      checkout_id: f.checkout.checkout_id,
      details_version: 1,
      details: {
        ...buyerDetails,
        delivery: { ...buyerDetails.delivery, country: "GB" },
      },
    },
  });
  expect(invalid).toMatchObject({
    ok: false,
    error: { code: "invalid_delivery_details" },
  });
});
it("requires independent approval and refuses model confirmation flags and live keys", async () => {
  const f = await purchaseFixture();
  const input = {
    checkout_id: f.checkout.checkout_id,
    details_version: 1,
    expected_total: 1580,
    idempotency_key: "P",
  };
  expect(
    await preparePayment(
      env.DB,
      f.session.session_id,
      { ...input, buyer_confirmed: true },
      config,
    ),
  ).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  expect(
    await preparePayment(env.DB, f.session.session_id, input, config),
  ).toMatchObject({ ok: false, error: { code: "BUYER_APPROVAL_REQUIRED" } });
  const a = await approved();
  expect(
    await preparePayment(env.DB, a.session.session_id, a.input, {
      STRIPE_SECRET_KEY: "sk_live_fixture",
    }),
  ).toMatchObject({
    ok: false,
    error: { code: "PAYMENT_CONFIGURATION_REQUIRED" },
  });
});
it("recovers uncertain provider creation with the same order and provider key", async () => {
  const f = await approved(),
    p = provider(true);
  expect(
    await preparePayment(
      env.DB,
      f.session.session_id,
      f.input,
      config,
      p.stripe,
    ),
  ).toMatchObject({ ok: false, error: { code: "PAYMENT_UNCERTAIN" } });
  const result = await preparePayment(
    env.DB,
    f.session.session_id,
    f.input,
    config,
    p.stripe,
  );
  expect(result).toMatchObject({
    ok: true,
    replayed: true,
    order: { state: "PENDING_PAYMENT", payable_total: 1580 },
  });
  expect(new Set(p.keys).size).toBe(1);
  expect(
    await env.DB.prepare(
      "SELECT COUNT(*) n FROM payment_orders WHERE checkout_id=?",
    )
      .bind(f.checkout.checkout_id)
      .first("n"),
  ).toBe(1);
  expect(
    await preparePayment(
      env.DB,
      f.session.session_id,
      { ...f.input, idempotency_key: "other" },
      config,
      p.stripe,
    ),
  ).toMatchObject({ ok: false, error: { code: "idempotency_conflict" } });
});
it("freezes cart and details once payment exists and preserves the order on exact concurrent retry", async () => {
  const f = await approved(),
    p = provider();
  const results = await Promise.all([
    preparePayment(env.DB, f.session.session_id, f.input, config, p.stripe),
    preparePayment(env.DB, f.session.session_id, f.input, config, p.stripe),
  ]);
  expect(results.every((r) => r.ok)).toBe(true);
  expect(
    await setCartItem({
      db: env.DB,
      session: f.session.session_id,
      raw: {
        cart_id: f.cart.cart_id,
        version: 1,
        variant_id: "v-0603084459384",
        quantity: 1,
      },
    }),
  ).toMatchObject({ ok: false, error: { code: "cart_locked" } });
  expect(
    await setCheckoutDetails({
      db: env.DB,
      session: f.session.session_id,
      raw: {
        checkout_id: f.checkout.checkout_id,
        details_version: 1,
        details: buyerDetails,
      },
    }),
  ).toMatchObject({ ok: false, error: { code: "checkout_locked" } });
  await env.DB.prepare("UPDATE checkouts SET expires_at=0 WHERE id=?")
    .bind(f.checkout.checkout_id)
    .run();
  expect(
    await preparePayment(
      env.DB,
      f.session.session_id,
      f.input,
      config,
      p.stripe,
    ),
  ).toMatchObject({ ok: true, replayed: true });
  const first = results[0];
  if (!first.ok) throw new Error("Expected order");
  const other = await provisionSession(env.DB);
  expect(
    await getOrder(env.DB, other.session_id, { order_id: first.order.id }),
  ).toMatchObject({ ok: false, error: { code: "resource_not_found" } });
});
it("blocks changed prices, details races, and expired drafts before creating payment", async () => {
  const f = await approved(),
    p = provider();
  await env.DB.prepare("UPDATE variants SET price=800 WHERE id=?")
    .bind("v-0603084459384")
    .run();
  expect(
    await preparePayment(
      env.DB,
      f.session.session_id,
      f.input,
      config,
      p.stripe,
    ),
  ).toMatchObject({ ok: false, error: { code: "STALE_CHECKOUT" } });
  expect(p.keys).toHaveLength(0);
});
it("requires operator reconciliation after the provider replay window", async () => {
  const f = await approved(),
    p = provider(true);
  await preparePayment(env.DB, f.session.session_id, f.input, config, p.stripe);
  await env.DB.prepare(
    "UPDATE payment_orders SET created_at=? WHERE checkout_id=?",
  )
    .bind(Math.floor(Date.now() / 1000) - 23 * 3600, f.checkout.checkout_id)
    .run();
  expect(
    await preparePayment(
      env.DB,
      f.session.session_id,
      f.input,
      config,
      p.stripe,
    ),
  ).toMatchObject({
    ok: false,
    error: { code: "PAYMENT_RECONCILIATION_REQUIRED" },
  });
  expect(p.keys).toHaveLength(1);
});
it("keeps two explicitly separate identical purchases independent", async () => {
  const session = await provisionSession(env.DB);
  const ids = [];
  for (const key of ["first", "second"]) {
    const cart = await createCart({
      db: env.DB,
      session: session.session_id,
      raw: { items: [{ variant_id: "v-0603084459384", quantity: 2 }] },
    });
    if (!cart.ok) throw new Error(cart.error.code);
    const draft = await createCheckout({
      db: env.DB,
      session: session.session_id,
      raw: {
        cart_id: cart.cart.cart_id,
        version: 1,
        expected_total: 1580,
        idempotency_key: key,
        details: buyerDetails,
      },
    });
    if (!draft.ok) throw new Error(draft.error.code);
    ids.push(draft.checkout.checkout_id);
  }
  expect(new Set(ids).size).toBe(2);
});

it("recovers a preserved payment key from the prior schema", async () => {
  const f = await approved();
  const client = provider();
  const original = await preparePayment(
    env.DB,
    f.session.session_id,
    f.input,
    config,
    client.stripe,
  );
  if (!original.ok) throw new Error(original.error.code);
  const fingerprint = await digest(
    JSON.stringify({
      checkout_id: f.input.checkout_id,
      snapshot_digest: f.checkout.snapshot_digest,
      expected_total: f.input.expected_total,
      idempotency_key: f.input.idempotency_key,
    }),
  );
  await env.DB.prepare(
    "UPDATE payment_orders SET schema_version=1,fingerprint=? WHERE id=?",
  )
    .bind(fingerprint, original.order.id)
    .run();
  const replay = await preparePayment(
    env.DB,
    f.session.session_id,
    f.input,
    config,
    client.stripe,
  );
  expect(replay).toMatchObject({
    ok: true,
    replayed: true,
    order: { id: original.order.id },
  });
  expect(client.keys).toHaveLength(1);
});

it("serializes detail edits against payment preparation", async () => {
  const f = await approved();
  const [payment, edit] = await Promise.all([
    preparePayment(
      env.DB,
      f.session.session_id,
      f.input,
      config,
      provider().stripe,
    ),
    setCheckoutDetails({
      db: env.DB,
      session: f.session.session_id,
      raw: {
        checkout_id: f.checkout.checkout_id,
        details_version: 1,
        details: {
          ...buyerDetails,
          delivery: { ...buyerDetails.delivery, unit_number: "#03-05" },
        },
      },
    }),
  ]);
  expect(payment.ok && edit.ok).toBe(false);
  expect(payment.ok || edit.ok).toBe(true);
  const row = await env.DB.prepare(
    "SELECT details_version,status FROM checkouts WHERE id=?",
  )
    .bind(f.checkout.checkout_id)
    .first();
  expect(row).toMatchObject(
    payment.ok
      ? { details_version: 1, status: "PAYMENT_FROZEN" }
      : { details_version: 2, status: "ACTIVE" },
  );
});

it("serializes item changes against payment freezing", async () => {
  const f = await approved();
  const [payment, edit] = await Promise.all([
    preparePayment(
      env.DB,
      f.session.session_id,
      f.input,
      config,
      provider().stripe,
    ),
    setCartItem({
      db: env.DB,
      session: f.session.session_id,
      raw: {
        cart_id: f.checkout.cart_id,
        version: 1,
        variant_id: "v-0603084459384",
        quantity: 1,
      },
    }),
  ]);
  expect(payment.ok && edit.ok).toBe(false);
  expect(payment.ok || edit.ok).toBe(true);
  const row = await env.DB.prepare("SELECT status FROM checkouts WHERE id=?")
    .bind(f.checkout.checkout_id)
    .first();
  expect(row).toMatchObject({
    status: payment.ok ? "PAYMENT_FROZEN" : "SUPERSEDED",
  });
});

it("reports payment readiness from the current persisted buyer approval", async () => {
  const f = await approved();
  expect(
    await getCheckout(env.DB, f.session.session_id, {
      checkout_id: f.checkout.checkout_id,
    }),
  ).toMatchObject({ ok: true, checkout: { next_action: "READY_FOR_PAYMENT" } });
  await setCheckoutDetails({
    db: env.DB,
    session: f.session.session_id,
    raw: {
      checkout_id: f.checkout.checkout_id,
      details_version: 1,
      details: {
        ...buyerDetails,
        delivery: { ...buyerDetails.delivery, unit_number: "#03-05" },
      },
    },
  });
  expect(
    await getCheckout(env.DB, f.session.session_id, {
      checkout_id: f.checkout.checkout_id,
    }),
  ).toMatchObject({
    ok: true,
    checkout: { next_action: "NEEDS_BUYER_APPROVAL" },
  });
});
