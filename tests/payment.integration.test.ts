import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import Stripe from "stripe";
import { startCheckout } from "../src/cart/checkout";
import { provisionSession } from "../src/cart/session";
import { setCartItem } from "../src/cart/service";
import {
  createBuyerReview,
  readBuyerReview,
  confirmBuyerReview,
} from "../src/payment/review";
import { getOrder, preparePayment } from "../src/payment/service";

const details = {
  contact: { recipient_name: "Payment Shopper", email: "payment@example.test" },
  address: {
    line1: "10 Payment Road",
    city: "Singapore",
    country_code: "SG",
    postal_code: "123456",
  },
};

async function proposal() {
  const session = await provisionSession(env.DB);
  await setCartItem(env.DB, session.session_id, {
    variant_id: "v-0603084459384",
    quantity: 2,
    expected_version: 0,
  });
  const result = await startCheckout(env.DB, session.session_id, {
    expected_version: 1,
    idempotency_key: "payment-proposal",
    ...details,
  });
  if (!result.ok) throw new Error(result.error.code);
  return { session, checkout: result.checkout };
}

it("quotes a separate simulated payable total and binds local buyer approval to the current snapshot", async () => {
  const { checkout } = await proposal();
  expect(checkout).toMatchObject({
    cart: { payable_total: null },
    payment_quote: {
      currency: "SGD",
      shipping: 0,
      tax: 0,
      payable_total: 1580,
      policy: "sg-demo-v1",
      simulated: true,
    },
  });
  const grant = await createBuyerReview(env.DB, checkout.id);
  expect(await readBuyerReview(env.DB, checkout.id, grant.token)).toMatchObject(
    { ok: true, confirmed: false, checkout: { id: checkout.id } },
  );
  const input = {
    token: grant.token,
    snapshot_digest: checkout.snapshot_digest,
    expected_total: 1580,
  };
  expect(
    await confirmBuyerReview(env.DB, checkout.id, {
      ...input,
      expected_total: 1581,
    }),
  ).toMatchObject({ ok: false, error: { code: "QUOTE_MISMATCH" } });
  expect(await confirmBuyerReview(env.DB, checkout.id, input)).toMatchObject({
    ok: true,
    confirmed: true,
  });
  expect(await confirmBuyerReview(env.DB, checkout.id, input)).toMatchObject({
    ok: true,
    confirmed: true,
  });
  const stored = JSON.stringify(
    (await env.DB.prepare("SELECT * FROM buyer_reviews").all()).results,
  );
  expect(stored).not.toContain(grant.token);
});

it("rejects stale, expired and incorrect buyer capabilities and keeps non-Singapore proposals merchandise-only", async () => {
  const { checkout, session } = await proposal();
  const grant = await createBuyerReview(env.DB, checkout.id);
  expect(
    await readBuyerReview(env.DB, checkout.id, "a".repeat(64)),
  ).toMatchObject({ ok: false, error: { code: "REVIEW_UNAVAILABLE" } });
  await setCartItem(env.DB, session.session_id, {
    variant_id: "v-0603084459384",
    quantity: 3,
    expected_version: 1,
  });
  expect(
    await confirmBuyerReview(env.DB, checkout.id, {
      token: grant.token,
      snapshot_digest: checkout.snapshot_digest,
      expected_total: 1580,
    }),
  ).toMatchObject({ ok: false, error: { code: "STALE_CHECKOUT" } });
  await env.DB.prepare(
    "UPDATE buyer_reviews SET expires_at=0 WHERE checkout_id=?",
  )
    .bind(checkout.id)
    .run();
  expect(await readBuyerReview(env.DB, checkout.id, grant.token)).toMatchObject(
    { ok: false, error: { code: "REVIEW_UNAVAILABLE" } },
  );
  const other = await startCheckout(env.DB, session.session_id, {
    expected_version: 2,
    idempotency_key: "foreign-address",
    ...details,
    address: { ...details.address, country_code: "GB" },
  });
  if (!other.ok) throw new Error(other.error.code);
  expect(other.checkout.payment_quote).toBeUndefined();
});

it("requires independent approval and recovers an uncertain Stripe request as one order", async () => {
  const { session, checkout } = await proposal();
  const input = {
    checkout_id: checkout.id,
    snapshot_digest: checkout.snapshot_digest,
    expected_total: 1580,
    idempotency_key: "one-payment-action",
  };
  const keys: string[] = [];
  let attempts = 0;
  const stripe = new Stripe("sk_test_fixture", {
    httpClient: Stripe.createFetchHttpClient(async (_url, init) => {
      keys.push(new Headers(init?.headers).get("Idempotency-Key") ?? "");
      attempts++;
      if (attempts === 1) throw new Error("Lost response");
      const params = new URLSearchParams(String(init?.body));
      return Response.json({
        id: "cs_test_recovered",
        url: "https://checkout.stripe.com/c/pay/cs_test_recovered",
        livemode: false,
        currency: "sgd",
        amount_total: 1580,
        client_reference_id: params.get("client_reference_id"),
        metadata: { order_id: params.get("metadata[order_id]") },
        expires_at: Number(params.get("expires_at")),
        status: "open",
        payment_status: "unpaid",
      });
    }),
    maxNetworkRetries: 0,
  });
  const config = { STRIPE_SECRET_KEY: "sk_test_fixture" };
  expect(
    await preparePayment(env.DB, session.session_id, input, config, stripe),
  ).toMatchObject({ ok: false, error: { code: "BUYER_APPROVAL_REQUIRED" } });
  const grant = await createBuyerReview(env.DB, checkout.id);
  await confirmBuyerReview(env.DB, checkout.id, {
    token: grant.token,
    snapshot_digest: checkout.snapshot_digest,
    expected_total: 1580,
  });
  expect(
    await preparePayment(env.DB, session.session_id, input, config, stripe),
  ).toMatchObject({ ok: false, error: { code: "PAYMENT_UNCERTAIN" } });
  const paidLink = await preparePayment(
    env.DB,
    session.session_id,
    input,
    config,
    stripe,
  );
  expect(paidLink).toMatchObject({
    ok: true,
    replayed: true,
    order: {
      state: "PENDING_PAYMENT",
      payable_total: 1580,
      payment_mode: "test",
      stock_reserved: false,
    },
  });
  if (!paidLink.ok) throw new Error(paidLink.error.code);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBe(keys[1]);
  expect(
    await getOrder(env.DB, session.session_id, { order_id: paidLink.order.id }),
  ).toMatchObject({ ok: true, order: { state: "PENDING_PAYMENT" } });
  expect(
    await env.DB.prepare(
      "SELECT COUNT(*) n FROM payment_orders WHERE checkout_id=?",
    )
      .bind(checkout.id)
      .first("n"),
  ).toBe(1);
  expect(
    await preparePayment(
      env.DB,
      session.session_id,
      { ...input, idempotency_key: "different-action-key" },
      config,
      stripe,
    ),
  ).toMatchObject({ ok: false, error: { code: "IDEMPOTENCY_CONFLICT" } });
  const other = await provisionSession(env.DB);
  expect(
    await getOrder(env.DB, other.session_id, { order_id: paidLink.order.id }),
  ).toMatchObject({ ok: false, error: { code: "RESOURCE_NOT_FOUND" } });
});

it("creates one order for concurrent identical actions and freezes the approved price across later cart edits", async () => {
  const { session, checkout } = await proposal();
  const grant = await createBuyerReview(env.DB, checkout.id);
  await confirmBuyerReview(env.DB, checkout.id, {
    token: grant.token,
    snapshot_digest: checkout.snapshot_digest,
    expected_total: 1580,
  });
  const requests: string[] = [];
  const stripe = new Stripe("sk_test_fixture", {
    maxNetworkRetries: 0,
    httpClient: Stripe.createFetchHttpClient(async (_url, init) => {
      requests.push(String(init?.body));
      const p = new URLSearchParams(String(init?.body));
      return Response.json({
        id: "cs_test_concurrent",
        url: "https://checkout.stripe.com/c/pay/cs_test_concurrent",
        livemode: false,
        currency: "sgd",
        amount_total: 1580,
        client_reference_id: p.get("client_reference_id"),
        metadata: { order_id: p.get("client_reference_id") },
        expires_at: Number(p.get("expires_at")),
      });
    }),
  });
  const input = {
    checkout_id: checkout.id,
    snapshot_digest: checkout.snapshot_digest,
    expected_total: 1580,
    idempotency_key: "concurrent-payment",
  };
  const results = await Promise.all([
    preparePayment(
      env.DB,
      session.session_id,
      input,
      { STRIPE_SECRET_KEY: "sk_test_fixture" },
      stripe,
    ),
    preparePayment(
      env.DB,
      session.session_id,
      input,
      { STRIPE_SECRET_KEY: "sk_test_fixture" },
      stripe,
    ),
  ]);
  expect(results.every((r) => r.ok)).toBe(true);
  if (!results[0].ok || !results[1].ok)
    throw new Error("Concurrent preparation failed");
  expect(results[0].order.id).toBe(results[1].order.id);
  expect(new Set(requests).size).toBe(1);
  await setCartItem(env.DB, session.session_id, {
    variant_id: "v-0603084459384",
    quantity: 3,
    expected_version: 1,
  });
  expect(
    await preparePayment(
      env.DB,
      session.session_id,
      input,
      { STRIPE_SECRET_KEY: "sk_test_fixture" },
      stripe,
    ),
  ).toMatchObject({
    ok: true,
    order: {
      id: results[0].order.id,
      payable_total: 1580,
      items: [{ quantity: 2 }],
    },
  });
});

it("blocks stale approvals, client confirmation fields, live keys and old quotes before creating an order", async () => {
  const { session, checkout } = await proposal();
  const input = {
    checkout_id: checkout.id,
    snapshot_digest: checkout.snapshot_digest,
    expected_total: 1580,
    idempotency_key: "blocked-payment",
  };
  expect(
    await preparePayment(
      env.DB,
      session.session_id,
      { ...input, confirmed: true },
      { STRIPE_SECRET_KEY: "sk_test_fixture" },
    ),
  ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
  expect(
    await preparePayment(env.DB, session.session_id, input, {
      STRIPE_SECRET_KEY: "sk_live_fixture",
    }),
  ).toMatchObject({
    ok: false,
    error: { code: "PAYMENT_CONFIGURATION_REQUIRED" },
  });
  const grant = await createBuyerReview(env.DB, checkout.id);
  await confirmBuyerReview(env.DB, checkout.id, {
    token: grant.token,
    snapshot_digest: checkout.snapshot_digest,
    expected_total: 1580,
  });
  await env.DB.prepare(
    "UPDATE variants SET price=800 WHERE id='v-0603084459384'",
  ).run();
  expect(
    await preparePayment(env.DB, session.session_id, input, {
      STRIPE_SECRET_KEY: "sk_test_fixture",
    }),
  ).toMatchObject({ ok: false, error: { code: "STALE_CHECKOUT" } });
  await env.DB.prepare(
    "UPDATE checkouts SET snapshot=json_remove(snapshot,'$.payment_quote','$.review_path') WHERE id=?",
  )
    .bind(checkout.id)
    .run();
  expect(
    await preparePayment(env.DB, session.session_id, input, {
      STRIPE_SECRET_KEY: "sk_test_fixture",
    }),
  ).toMatchObject({ ok: false, error: { code: "QUOTE_UNAVAILABLE" } });
  expect(
    await env.DB.prepare(
      "SELECT COUNT(*) n FROM payment_orders WHERE checkout_id=?",
    )
      .bind(checkout.id)
      .first("n"),
  ).toBe(0);
});

it("stops provider creation retries at the replay-window boundary", async () => {
  const { session, checkout } = await proposal();
  const grant = await createBuyerReview(env.DB, checkout.id);
  await confirmBuyerReview(env.DB, checkout.id, {
    token: grant.token,
    snapshot_digest: checkout.snapshot_digest,
    expected_total: 1580,
  });
  let calls = 0;
  const stripe = new Stripe("sk_test_fixture", {
    maxNetworkRetries: 0,
    httpClient: Stripe.createFetchHttpClient(async () => {
      calls++;
      throw new Error("Timeout");
    }),
  });
  const input = {
    checkout_id: checkout.id,
    snapshot_digest: checkout.snapshot_digest,
    expected_total: 1580,
    idempotency_key: "reconcile-payment",
  };
  await preparePayment(
    env.DB,
    session.session_id,
    input,
    { STRIPE_SECRET_KEY: "sk_test_fixture" },
    stripe,
  );
  await env.DB.prepare(
    "UPDATE payment_orders SET created_at=created_at-82800 WHERE checkout_id=?",
  )
    .bind(checkout.id)
    .run();
  expect(
    await preparePayment(
      env.DB,
      session.session_id,
      input,
      { STRIPE_SECRET_KEY: "sk_test_fixture" },
      stripe,
    ),
  ).toMatchObject({
    ok: false,
    error: { code: "PAYMENT_RECONCILIATION_REQUIRED" },
  });
  expect(calls).toBe(1);
});
