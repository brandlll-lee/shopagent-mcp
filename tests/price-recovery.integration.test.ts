import { env } from "cloudflare:workers";
import Stripe from "stripe";
import { expect, it } from "vitest";
import { createCheckout, getCheckout } from "../src/cart/checkout";
import { provisionSession } from "../src/cart/session";
import {
  confirmBuyerReview,
  createBuyerReview,
  readBuyerReview,
} from "../src/payment/review";
import { preparePayment } from "../src/payment/service";
import { buyerDetails, purchaseFixture } from "./purchase-fixture";

const variant = "v-0603084459384";
const config = { STRIPE_SECRET_KEY: "sk_test_fixture" };
async function price(value = 800) {
  await env.DB.prepare("UPDATE variants SET price=? WHERE id=?")
    .bind(value, variant)
    .run();
}
async function approved() {
  const f = await purchaseFixture();
  const grant = await createBuyerReview(env.DB, f.checkout.checkout_id);
  expect(
    await confirmBuyerReview(env.DB, f.checkout.checkout_id, {
      token: grant.token,
      snapshot_digest: f.checkout.snapshot_digest,
      expected_total: 1580,
    }),
  ).toMatchObject({ ok: true });
  return { ...f, grant };
}
function replace(f: Awaited<ReturnType<typeof purchaseFixture>>, raw = {}) {
  return createCheckout({
    db: env.DB,
    session: f.session.session_id,
    raw: {
      cart_id: f.cart.cart_id,
      version: 1,
      expected_total: 1600,
      idempotency_key: "replacement",
      ...raw,
    },
  });
}
async function records() {
  return Promise.all(
    ["carts", "checkouts", "buyer_reviews", "payment_orders"].map(
      async (table) =>
        (await env.DB.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all())
          .results,
    ),
  );
}
function provider(fail = false) {
  let calls = 0;
  const stripe = new Stripe(config.STRIPE_SECRET_KEY, {
    maxNetworkRetries: 0,
    httpClient: Stripe.createFetchHttpClient(async (_url, init) => {
      calls++;
      if (fail) throw new Error("Provider response lost");
      const p = new URLSearchParams(String(init?.body));
      const id = p.get("client_reference_id");
      return Response.json({
        id: `cs_test_${id}`,
        url: `https://checkout.stripe.com/c/pay/${id}`,
        livemode: false,
        currency: "sgd",
        amount_total:
          Number(p.get("line_items[0][price_data][unit_amount]")) *
          Number(p.get("line_items[0][quantity]")),
        client_reference_id: id,
        metadata: { order_id: id },
        expires_at: Number(p.get("expires_at")),
      });
    }),
  });
  return { stripe, count: () => calls };
}
it("replaces a price-stale draft on the same locked cart and requires a new approval", async () => {
  const f = await approved();
  await price();
  expect(
    await getCheckout(env.DB, f.session.session_id, {
      checkout_id: f.checkout.checkout_id,
    }),
  ).toMatchObject({
    checkout: { validity: "STALE", next_action: "REBUILD_CHECKOUT" },
  });
  const next = await replace(f);
  expect(next).toMatchObject({
    ok: true,
    checkout: {
      cart_id: f.cart.cart_id,
      details: f.checkout.details,
      details_version: 1,
      validity: "CURRENT",
      next_action: "NEEDS_BUYER_APPROVAL",
      quote: { total: 1600 },
    },
  });
  if (!next.ok) throw new Error(next.error.code);
  expect(next.checkout.checkout_id).not.toBe(f.checkout.checkout_id);
  expect(
    await readBuyerReview(env.DB, f.checkout.checkout_id, f.grant.token),
  ).toMatchObject({ ok: false });
  expect(
    await env.DB.prepare("SELECT COUNT(*) n FROM buyer_reviews").first("n"),
  ).toBe(0);
  const client = provider();
  const input = {
    checkout_id: next.checkout.checkout_id,
    details_version: 1,
    expected_total: 1600,
    idempotency_key: "pay",
  };
  expect(
    await preparePayment(
      env.DB,
      f.session.session_id,
      input,
      config,
      client.stripe,
    ),
  ).toMatchObject({ ok: false, error: { code: "BUYER_APPROVAL_REQUIRED" } });
  const grant = await createBuyerReview(env.DB, next.checkout.checkout_id);
  expect(
    await confirmBuyerReview(env.DB, next.checkout.checkout_id, {
      token: grant.token,
      snapshot_digest: next.checkout.snapshot_digest,
      expected_total: 1600,
    }),
  ).toMatchObject({ ok: true });
  expect(
    await preparePayment(
      env.DB,
      f.session.session_id,
      input,
      config,
      client.stripe,
    ),
  ).toMatchObject({
    ok: true,
    order: { state: "PENDING_PAYMENT", payable_total: 1600 },
  });
  expect(client.count()).toBe(1);
});
it("preserves old and replacement request identity", async () => {
  const f = await purchaseFixture();
  const original = await env.DB.prepare(
    "SELECT key_digest FROM checkouts WHERE id=?",
  )
    .bind(f.checkout.checkout_id)
    .first();
  expect(original).toBeTruthy();
  const cart = await env.DB.prepare("SELECT * FROM carts WHERE id=?")
    .bind(f.cart.cart_id)
    .first();
  await price();
  const next = await replace(f, { details: buyerDetails });
  expect(next.ok).toBe(true);
  expect(await replace(f, { details: buyerDetails })).toMatchObject({
    ok: true,
    replayed: true,
    checkout: next.ok ? { checkout_id: next.checkout.checkout_id } : {},
  });
  expect(
    await replace(f, { expected_total: 1601, details: buyerDetails }),
  ).toMatchObject({ ok: false, error: { code: "idempotency_conflict" } });
  expect(
    await getCheckout(env.DB, f.session.session_id, {
      checkout_id: f.checkout.checkout_id,
    }),
  ).toMatchObject({
    checkout: { status: "SUPERSEDED", quote: { total: 1580 } },
  });
  expect(cart).toMatchObject({ state: "LOCKED", version: 1 });
  expect(
    await replace(f, {
      idempotency_key: f.key,
      expected_total: 1580,
      details: buyerDetails,
    }),
  ).toMatchObject({
    ok: true,
    replayed: true,
    checkout: { checkout_id: f.checkout.checkout_id, status: "SUPERSEDED" },
  });
  expect(
    await replace(f, { idempotency_key: f.key, details: buyerDetails }),
  ).toMatchObject({ ok: false, error: { code: "idempotency_conflict" } });
});
for (const condition of [
  "normal lock",
  "stock",
  "package",
  "name",
  "delivery",
  "details",
  "version",
  "total",
  "quote",
  "owner",
  "schema",
] as const) {
  it(`preserves records when recovery fails: ${condition}`, async () => {
    const f = await approved();
    if (condition !== "normal lock") await price();
    if (condition === "stock")
      await env.DB.prepare("UPDATE variants SET stock=stock+1 WHERE id=?")
        .bind(variant)
        .run();
    if (condition === "package")
      await env.DB.prepare(
        "UPDATE variants SET quantity=json_set(quantity,'$.pack_quantity',3) WHERE id=?",
      )
        .bind(variant)
        .run();
    if (condition === "name")
      await env.DB.prepare(
        "UPDATE products SET name=name||' changed' WHERE id=(SELECT product_id FROM variants WHERE id=?)",
      )
        .bind(variant)
        .run();
    if (condition === "delivery")
      await env.DB.prepare(
        "UPDATE variants SET delivery_max_days=delivery_max_days+1 WHERE id=?",
      )
        .bind(variant)
        .run();
    if (condition === "quote")
      await env.DB.prepare("UPDATE variants SET stock=0 WHERE id=?")
        .bind(variant)
        .run();
    if (condition === "schema")
      await env.DB.prepare("UPDATE checkouts SET schema_version=1 WHERE id=?")
        .bind(f.checkout.checkout_id)
        .run();
    const before = await records();
    const result =
      condition === "owner"
        ? await createCheckout({
            db: env.DB,
            session: (await provisionSession(env.DB)).session_id,
            raw: {
              cart_id: f.cart.cart_id,
              version: 1,
              expected_total: 1600,
              idempotency_key: "other",
            },
          })
        : await replace(f, {
            ...(condition === "details"
              ? {
                  details: {
                    ...buyerDetails,
                    delivery: {
                      ...buyerDetails.delivery,
                      unit_number: "#02-01",
                    },
                  },
                }
              : {}),
            ...(condition === "version" ? { version: 2 } : {}),
            ...(condition === "total" ? { expected_total: 1601 } : {}),
          });
    expect(result.ok).toBe(false);
    expect(await records()).toEqual(before);
  });
}
it("serializes two replacement keys and retains the winning review", async () => {
  const f = await approved();
  await price();
  const results = await Promise.all([
    replace(f),
    replace(f, { idempotency_key: "competitor" }),
  ]);
  expect(results.filter((r) => r.ok)).toHaveLength(1);
  const winner = results.find((r) => r.ok);
  if (!winner?.ok) throw new Error("Expected a replacement");
  const grant = await createBuyerReview(env.DB, winner.checkout.checkout_id);
  expect((await replace(f, { idempotency_key: "third" })).ok).toBe(false);
  expect(
    await readBuyerReview(env.DB, winner.checkout.checkout_id, grant.token),
  ).toMatchObject({ ok: true });
  expect(
    await env.DB.prepare(
      "SELECT COUNT(*) n FROM checkouts WHERE status='ACTIVE' AND cart_id=?",
    )
      .bind(f.cart.cart_id)
      .first("n"),
  ).toBe(1);
});
it("rolls back cart, approval and old draft when replacement insertion fails", async () => {
  const f = await approved();
  await price();
  await env.DB.exec(
    "CREATE TRIGGER replacement_failure BEFORE INSERT ON checkouts BEGIN SELECT RAISE(ABORT, 'injected failure'); END;",
  );
  try {
    const before = await records();
    expect(await replace(f)).toMatchObject({
      ok: false,
      error: { code: "storage_unavailable" },
    });
    expect(await records()).toEqual(before);
  } finally {
    await env.DB.exec("DROP TRIGGER replacement_failure");
  }
});
for (const state of [
  "PREPARING_PAYMENT",
  "PAYMENT_UNCERTAIN",
  "PENDING_PAYMENT",
  "PAID",
  "EXPIRED",
] as const) {
  it(`keeps payment recovery in its original purchase: ${state}`, async () => {
    const f = await approved();
    const client = provider(true);
    await preparePayment(
      env.DB,
      f.session.session_id,
      {
        checkout_id: f.checkout.checkout_id,
        details_version: 1,
        expected_total: 1580,
        idempotency_key: "payment",
      },
      config,
      client.stripe,
    );
    await env.DB.prepare(
      "UPDATE payment_orders SET state=? WHERE checkout_id=?",
    )
      .bind(state, f.checkout.checkout_id)
      .run();
    await price();
    const before = await records();
    expect((await replace(f)).ok).toBe(false);
    expect(await records()).toEqual(before);
  });
}
it("serializes stale payment preparation against replacement", async () => {
  const f = await approved();
  await price();
  const client = provider();
  const [payment, replacement] = await Promise.all([
    preparePayment(
      env.DB,
      f.session.session_id,
      {
        checkout_id: f.checkout.checkout_id,
        details_version: 1,
        expected_total: 1580,
        idempotency_key: "payment",
      },
      config,
      client.stripe,
    ),
    replace(f),
  ]);
  expect(payment.ok).toBe(false);
  expect(replacement.ok).toBe(true);
  expect(client.count()).toBe(0);
  expect(
    await env.DB.prepare(
      "SELECT COUNT(*) n FROM payment_orders WHERE cart_id=?",
    )
      .bind(f.cart.cart_id)
      .first("n"),
  ).toBe(0);
});
it("blocks replacement when a payment order exists on an active draft", async () => {
  const f = await approved();
  await preparePayment(
    env.DB,
    f.session.session_id,
    {
      checkout_id: f.checkout.checkout_id,
      details_version: 1,
      expected_total: 1580,
      idempotency_key: "payment",
    },
    config,
    provider(true).stripe,
  );
  await env.DB.prepare("UPDATE checkouts SET status='ACTIVE' WHERE id=?")
    .bind(f.checkout.checkout_id)
    .run();
  await price();
  const before = await records();
  expect((await replace(f)).ok).toBe(false);
  expect(await records()).toEqual(before);
});
it("keeps an in-flight payment when its order commits before the price change", async () => {
  const f = await approved();
  let release: () => void = () => {};
  let reached: () => void = () => {};
  const pause = new Promise<void>((resolve) => {
    release = resolve;
  });
  const ready = new Promise<void>((resolve) => {
    reached = resolve;
  });
  const stripe = new Stripe(config.STRIPE_SECRET_KEY, {
    maxNetworkRetries: 0,
    httpClient: Stripe.createFetchHttpClient(async () => {
      reached();
      await pause;
      throw new Error("Provider response lost");
    }),
  });
  const payment = preparePayment(
    env.DB,
    f.session.session_id,
    {
      checkout_id: f.checkout.checkout_id,
      details_version: 1,
      expected_total: 1580,
      idempotency_key: "payment",
    },
    config,
    stripe,
  );
  try {
    await ready;
    await price();
    expect((await replace(f)).ok).toBe(false);
  } finally {
    release();
  }
  expect(await payment).toMatchObject({
    ok: false,
    error: { code: "PAYMENT_UNCERTAIN" },
  });
  expect(
    await getCheckout(env.DB, f.session.session_id, {
      checkout_id: f.checkout.checkout_id,
    }),
  ).toMatchObject({
    checkout: { status: "PAYMENT_FROZEN", next_action: "PAYMENT_FROZEN" },
  });
});
