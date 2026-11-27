import { env } from "cloudflare:workers";
import Stripe from "stripe";
import { expect, it, vi } from "vitest";
import { confirmBuyerReview, createBuyerReview } from "../src/payment/review";
import { getOrder, preparePayment } from "../src/payment/service";
import { paymentWebhook } from "../src/payment/webhook";
import { requestSpan, traceDatabase } from "../src/telemetry/trace";
import { purchaseFixture } from "./purchase-fixture";

const secret = "whsec_fixture";
const stripe = new Stripe("sk_test_fixture", {
  maxNetworkRetries: 0,
  httpClient: Stripe.createFetchHttpClient(async (_url, init) => {
    const params = new URLSearchParams(String(init?.body));
    const id = `cs_test_${params.get("client_reference_id")}`;
    return Response.json({
      id,
      url: `https://checkout.stripe.com/c/pay/${id}`,
      livemode: false,
      currency: "sgd",
      amount_total: 1580,
      client_reference_id: params.get("client_reference_id"),
      metadata: { order_id: params.get("client_reference_id") },
      expires_at: Number(params.get("expires_at")),
    });
  }),
});
async function prepared() {
  const { session, checkout } = await purchaseFixture();
  const grant = await createBuyerReview(env.DB, checkout.checkout_id);
  await confirmBuyerReview(env.DB, checkout.checkout_id, {
    token: grant.token,
    snapshot_digest: checkout.snapshot_digest,
    expected_total: 1580,
  });
  const p = await preparePayment(
    env.DB,
    session.session_id,
    {
      checkout_id: checkout.checkout_id,
      details_version: checkout.details_version,
      expected_total: 1580,
      idempotency_key: "webhook-payment",
    },
    { STRIPE_SECRET_KEY: "sk_test_fixture" },
    stripe,
  );
  if (!p.ok) throw new Error(p.error.code);
  return { session, order: p.order };
}
async function event(
  orderId: string,
  type = "checkout.session.completed",
  changes: Record<string, unknown> = {},
  eventId = crypto.randomUUID(),
) {
  const payload = JSON.stringify({
    id: eventId,
    object: "event",
    type,
    livemode: false,
    data: {
      object: {
        id: `cs_test_${orderId}`,
        object: "checkout.session",
        client_reference_id: orderId,
        metadata: { order_id: orderId },
        livemode: false,
        currency: "sgd",
        amount_total: 1580,
        payment_status: "paid",
        status: "complete",
        ...changes,
      },
    },
  });
  const signature = await stripe.webhooks.generateTestHeaderStringAsync({
    payload,
    secret,
    cryptoProvider: Stripe.createSubtleCryptoProvider(),
  });
  return new Request("http://localhost/webhooks/stripe", {
    method: "POST",
    headers: { "Stripe-Signature": signature },
    body: payload,
  });
}

it("verifies signed money facts and applies duplicate payment events once without regressing paid state", async () => {
  const { session, order } = await prepared();
  expect(
    (
      await paymentWebhook(
        new Request("http://localhost/webhooks/stripe", {
          method: "POST",
          body: "{}",
        }),
        env.DB,
        { STRIPE_WEBHOOK_SECRET: secret },
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await paymentWebhook(
        await event(order.id, "checkout.session.completed", {
          amount_total: 1581,
        }),
        env.DB,
        { STRIPE_WEBHOOK_SECRET: secret },
      )
    ).status,
  ).toBe(400);
  const request = await event(order.id);
  const results = await Promise.all([
    paymentWebhook(request.clone(), env.DB, { STRIPE_WEBHOOK_SECRET: secret }),
    paymentWebhook(request.clone(), env.DB, { STRIPE_WEBHOOK_SECRET: secret }),
  ]);
  expect(results.map((r) => r.status)).toEqual([200, 200]);
  const log = vi.spyOn(console, "info");
  await paymentWebhook(
    await event(order.id, "checkout.session.expired", {
      status: "expired",
      payment_status: "unpaid",
    }),
    env.DB,
    { STRIPE_WEBHOOK_SECRET: secret },
  );
  expect(JSON.parse(String(log.mock.calls.at(-1)?.[0]))).toMatchObject({
    payment_state: "PAID",
  });
  log.mockRestore();
  expect(
    await getOrder(env.DB, session.session_id, { order_id: order.id }),
  ).toMatchObject({
    ok: true,
    order: { state: "PAID", payment_url: null, payable_total: 1580 },
  });
  expect(
    await env.DB.prepare(
      "SELECT COUNT(*) n FROM payment_events WHERE order_id=? AND type='checkout.session.completed'",
    )
      .bind(order.id)
      .first("n"),
  ).toBe(1);
});

it("ignores unpaid completion and rejects live, mismatched, altered or oversized events", async () => {
  const { session, order } = await prepared();
  const config = { STRIPE_WEBHOOK_SECRET: secret };
  expect(
    (
      await paymentWebhook(
        await event(order.id, "checkout.session.completed", {
          payment_status: "unpaid",
        }),
        env.DB,
        config,
      )
    ).status,
  ).toBe(200);
  for (const fields of [
    { livemode: true },
    { currency: "usd" },
    { id: "cs_test_other" },
    { metadata: { order_id: "different" } },
  ])
    expect(
      (
        await paymentWebhook(
          await event(order.id, "checkout.session.completed", fields),
          env.DB,
          config,
        )
      ).status,
    ).toBe(400);
  const valid = await event(order.id);
  expect(
    (
      await paymentWebhook(
        new Request(valid.url, {
          method: "POST",
          headers: valid.headers,
          body: (await valid.text()) + " ",
        }),
        env.DB,
        config,
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await paymentWebhook(
        new Request("http://localhost/webhooks/stripe", {
          method: "POST",
          body: "x".repeat(262145),
        }),
        env.DB,
        config,
      )
    ).status,
  ).toBe(413);
  expect(
    await getOrder(env.DB, session.session_id, { order_id: order.id }),
  ).toMatchObject({ ok: true, order: { state: "PENDING_PAYMENT" } });
  await paymentWebhook(
    await event(order.id, "checkout.session.expired", {
      status: "expired",
      payment_status: "unpaid",
    }),
    env.DB,
    config,
  );
  expect(
    await getOrder(env.DB, session.session_id, { order_id: order.id }),
  ).toMatchObject({ ok: true, order: { state: "EXPIRED", payment_url: null } });
});

it("accepts a valid event before the session creation acknowledgement and rolls back on event storage failure", async () => {
  const { session, order } = await prepared();
  await env.DB.prepare(
    "UPDATE payment_orders SET stripe_session_id=NULL,payment_url=NULL,state='PAYMENT_UNCERTAIN' WHERE id=?",
  )
    .bind(order.id)
    .run();
  const request = await event(order.id);
  await env.DB.exec(
    "CREATE TRIGGER payment_event_failure BEFORE INSERT ON payment_events BEGIN SELECT RAISE(ABORT,'controlled event failure'); END;",
  );
  try {
    expect(
      (
        await paymentWebhook(request.clone(), env.DB, {
          STRIPE_WEBHOOK_SECRET: secret,
        })
      ).status,
    ).toBe(503);
    expect(
      await getOrder(env.DB, session.session_id, { order_id: order.id }),
    ).toMatchObject({ ok: true, order: { state: "PAYMENT_UNCERTAIN" } });
  } finally {
    await env.DB.exec("DROP TRIGGER payment_event_failure");
  }
  expect(
    (
      await paymentWebhook(request.clone(), env.DB, {
        STRIPE_WEBHOOK_SECRET: secret,
      })
    ).status,
  ).toBe(200);
  expect(
    await getOrder(env.DB, session.session_id, { order_id: order.id }),
  ).toMatchObject({ ok: true, order: { state: "PAID" } });
});

it("links repeated signed events to their stored origin and closes only that cart", async () => {
  const f = await prepared();
  const origin = requestSpan(null, "origin");
  await env.DB.prepare(
    "UPDATE payment_orders SET origin_trace_id=?,origin_span_id=? WHERE id=?",
  )
    .bind(origin.trace_id, origin.span_id, f.order.id)
    .run();
  const logs = vi.spyOn(console, "info").mockImplementation(() => {});
  try {
    const request = await event(f.order.id);
    for (let i = 0; i < 2; i++) {
      const root = requestSpan(null, "event");
      expect(
        (
          await paymentWebhook(request.clone(), traceDatabase(env.DB, root), {
            STRIPE_WEBHOOK_SECRET: secret,
          })
        ).status,
      ).toBe(200);
      root.finish("success");
    }
    const spans = logs.mock.calls
      .map(([value]) => JSON.parse(String(value)))
      .filter((r) => r.event === "span" && r.name === "http.request");
    expect(spans).toHaveLength(2);
    for (const s of spans)
      expect(s.links).toContainEqual({
        trace_id: origin.trace_id,
        span_id: origin.span_id,
      });
    expect(
      await env.DB.prepare("SELECT state FROM carts WHERE id=?")
        .bind(f.order.cart_id)
        .first(),
    ).toMatchObject({ state: "CLOSED" });
    expect(
      await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM payment_events WHERE order_id=?",
      )
        .bind(f.order.id)
        .first(),
    ).toMatchObject({ n: 1 });
  } finally {
    logs.mockRestore();
  }
});
