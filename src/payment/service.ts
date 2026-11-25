import type Stripe from "stripe";
import { checkoutSchema } from "../cart/contracts";
import { cartFactsSql } from "../cart/service";
import { digest } from "../cart/session";
import {
  orderInputSchema,
  orderSchema,
  type PaymentConfig,
  paymentFailure,
  paymentInputSchema,
  paymentStorageFailure,
} from "./contracts";
import { appUrl, stripeClient } from "./stripe";

export type OrderRow = {
  id: string;
  session_id: string;
  checkout_id: string;
  key_digest: string;
  fingerprint: string;
  snapshot: string;
  snapshot_digest: string;
  total: number;
  app_url: string;
  created_at: number;
  state:
    | "PREPARING_PAYMENT"
    | "PAYMENT_UNCERTAIN"
    | "PENDING_PAYMENT"
    | "PAID"
    | "EXPIRED";
  stripe_session_id: string | null;
  payment_url: string | null;
  expires_at: number | null;
  paid_at: number | null;
};

export function orderView(row: OrderRow) {
  const snapshot = checkoutSchema.parse({
    ...JSON.parse(row.snapshot),
    snapshot_digest: row.snapshot_digest,
    validity: "CURRENT",
  });
  return orderSchema.parse({
    id: row.id,
    checkout_id: row.checkout_id,
    snapshot_digest: row.snapshot_digest,
    state: row.state,
    currency: "SGD",
    money_unit: "cents",
    merchandise_subtotal: row.total,
    shipping: 0,
    tax: 0,
    payable_total: row.total,
    simulated: true,
    payment_mode: "test",
    stock_reserved: false,
    items: snapshot.cart.items.map((i) => ({
      variant_id: i.variant_id,
      name: i.name,
      quantity: i.quantity,
      unit_price: i.unit_price,
      line_total: i.line_total,
    })),
    payment_url:
      row.state === "PENDING_PAYMENT" &&
      (row.expires_at ?? 0) > Math.floor(Date.now() / 1000)
        ? row.payment_url
        : null,
    expires_at: row.expires_at,
    paid_at: row.paid_at,
  });
}

export async function getOrder(
  db: D1Database,
  session: string | null,
  raw: unknown,
) {
  if (!session)
    return paymentFailure(
      "UNAUTHENTICATED",
      "A session credential is required.",
      "Connect with your session credential.",
    );
  const parsed = orderInputSchema.safeParse(raw);
  if (!parsed.success)
    return paymentFailure(
      "INVALID_INPUT",
      "Order arguments are invalid.",
      "Use a returned order ID.",
    );
  try {
    const row = await db
      .prepare("SELECT * FROM payment_orders WHERE id=? AND session_id=?")
      .bind(parsed.data.order_id, session)
      .first<OrderRow>();
    return row
      ? { ok: true as const, order: orderView(row) }
      : paymentFailure(
          "RESOURCE_NOT_FOUND",
          "The order is unavailable for this session.",
          "Use an order created by this session.",
        );
  } catch {
    return paymentStorageFailure();
  }
}

export async function preparePayment(
  db: D1Database,
  session: string | null,
  raw: unknown,
  config: PaymentConfig,
  provider?: Stripe,
) {
  if (!session)
    return paymentFailure(
      "UNAUTHENTICATED",
      "A session credential is required.",
      "Connect with your session credential.",
    );
  const parsed = paymentInputSchema.safeParse(raw);
  if (!parsed.success)
    return paymentFailure(
      "INVALID_INPUT",
      "Payment arguments are invalid.",
      "Use a payable checkout ID, exact snapshot digest and total, and one action key.",
    );
  const input = parsed.data;
  const stripe = provider ?? stripeClient(config);
  if (!stripe || !/^(?:sk|rk)_test_/.test(config.STRIPE_SECRET_KEY ?? ""))
    return paymentFailure(
      "PAYMENT_CONFIGURATION_REQUIRED",
      "Test payment configuration is unavailable.",
      "Ask the operator to configure a Stripe Sandbox API key.",
    );
  const fingerprint = await digest(JSON.stringify(input));
  const keyDigest = await digest(input.idempotency_key);
  let row: OrderRow | null = null;
  let replayed = true;
  const find = () =>
    db
      .prepare(
        "SELECT * FROM payment_orders WHERE session_id=? AND (key_digest=? OR checkout_id=?)",
      )
      .bind(session, keyDigest, input.checkout_id)
      .first<OrderRow>();
  try {
    row = await find();
    if (!row) {
      const checkout = await db
        .prepare("SELECT * FROM checkouts WHERE id=? AND session_id=?")
        .bind(input.checkout_id, session)
        .first<{ snapshot: string; snapshot_digest: string }>();
      if (!checkout)
        return paymentFailure(
          "RESOURCE_NOT_FOUND",
          "The checkout is unavailable for this session.",
          "Use your own checkout ID.",
        );
      const snapshot = checkoutSchema.parse({
        ...JSON.parse(checkout.snapshot),
        snapshot_digest: checkout.snapshot_digest,
        validity: "CURRENT",
      });
      if (!snapshot.payment_quote)
        return paymentFailure(
          "QUOTE_UNAVAILABLE",
          "This proposal has no supported payment quote.",
          "Create a new Singapore demo checkout and review it.",
        );
      if (
        snapshot.snapshot_digest !== input.snapshot_digest ||
        snapshot.payment_quote.payable_total !== input.expected_total
      )
        return paymentFailure(
          "QUOTE_MISMATCH",
          "The snapshot or total changed.",
          "Review the exact current proposal.",
        );
      const review = await db
        .prepare(
          "SELECT confirmed_at FROM buyer_reviews WHERE checkout_id=? AND snapshot_digest=? AND expires_at>?",
        )
        .bind(
          input.checkout_id,
          input.snapshot_digest,
          Math.floor(Date.now() / 1000),
        )
        .first<{ confirmed_at: number | null }>();
      if (!review?.confirmed_at)
        return paymentFailure(
          "BUYER_APPROVAL_REQUIRED",
          "Independent buyer approval is required.",
          "Ask the local operator for the buyer review link. The buyer must approve the displayed details and total.",
        );
      const id = crypto.randomUUID();
      const now = Math.floor(Date.now() / 1000);
      try {
        const inserted = await db
          .prepare(`INSERT INTO payment_orders(id,session_id,checkout_id,key_digest,fingerprint,snapshot,snapshot_digest,total,app_url,created_at,state)
          SELECT ?,c.session_id,c.id,?,?,c.snapshot,c.snapshot_digest,?,?,?,'PREPARING_PAYMENT'
          FROM checkouts c JOIN carts t ON t.session_id=c.session_id JOIN buyer_reviews r ON r.checkout_id=c.id
          WHERE c.id=? AND c.session_id=? AND c.snapshot_digest=? AND t.version=c.cart_version
          AND (${cartFactsSql.replaceAll("i.session_id=?", "i.session_id=c.session_id")})=c.facts
          AND r.snapshot_digest=c.snapshot_digest AND r.confirmed_at IS NOT NULL AND r.expires_at>?`)
          .bind(
            id,
            keyDigest,
            fingerprint,
            input.expected_total,
            appUrl(config),
            now,
            input.checkout_id,
            session,
            input.snapshot_digest,
            now,
          )
          .run();
        if (!inserted.meta.changes)
          return paymentFailure(
            "STALE_CHECKOUT",
            "The checkout changed before payment preparation.",
            "Prepare and approve a fresh checkout.",
          );
        replayed = false;
      } catch {
        row = await find();
        if (!row) return paymentStorageFailure();
      }
      row = await find();
    }
    if (!row) return paymentStorageFailure();
    if (
      row.fingerprint !== fingerprint ||
      row.checkout_id !== input.checkout_id ||
      row.key_digest !== keyDigest
    )
      return paymentFailure(
        "IDEMPOTENCY_CONFLICT",
        "This action or checkout is bound to different payment arguments.",
        "Retry the original action and arguments. A new purchase needs a fresh checkout and approval.",
      );
    if (
      row.stripe_session_id ||
      row.state === "PAID" ||
      row.state === "EXPIRED"
    )
      return { ok: true as const, replayed, order: orderView(row) };
    if (Math.floor(Date.now() / 1000) - row.created_at >= 23 * 3600)
      return paymentFailure(
        "PAYMENT_RECONCILIATION_REQUIRED",
        "The safe provider retry window ended.",
        "Ask the operator to reconcile this existing order. Do not create another payment.",
      );
    const frozen = checkoutSchema.parse({
      ...JSON.parse(row.snapshot),
      snapshot_digest: row.snapshot_digest,
      validity: "CURRENT",
    });
    let result: Stripe.Checkout.Session;
    try {
      result = await stripe.checkout.sessions.create(
        {
          mode: "payment",
          allowed_payment_method_types: ["card"],
          client_reference_id: row.id,
          metadata: { order_id: row.id },
          line_items: frozen.cart.items.map((i) => ({
            quantity: i.quantity,
            price_data: {
              currency: "sgd",
              unit_amount: i.unit_price as number,
              product_data: { name: i.name as string },
            },
          })),
          success_url: `${row.app_url}/payment/return`,
          cancel_url: `${row.app_url}/payment/cancel`,
          expires_at: row.created_at + 3600,
        },
        { idempotencyKey: `shopagent-order-${row.id}` },
      );
      if (
        result.livemode !== false ||
        result.currency !== "sgd" ||
        result.amount_total !== row.total ||
        result.client_reference_id !== row.id ||
        result.metadata?.order_id !== row.id ||
        !/^cs_test_/.test(result.id) ||
        !result.url ||
        new URL(result.url).origin !== "https://checkout.stripe.com"
      )
        throw new Error("Unexpected Stripe session");
    } catch {
      await db
        .prepare(
          "UPDATE payment_orders SET state='PAYMENT_UNCERTAIN' WHERE id=? AND state='PREPARING_PAYMENT'",
        )
        .bind(row.id)
        .run();
      return paymentFailure(
        "PAYMENT_UNCERTAIN",
        "The payment preparation result is uncertain.",
        "Retry exactly the same action key and arguments. Do not create a new order.",
      );
    }
    await db
      .prepare(`UPDATE payment_orders SET stripe_session_id=COALESCE(stripe_session_id,?),payment_url=?,expires_at=?,
      state=CASE WHEN state IN ('PAID','EXPIRED') THEN state ELSE 'PENDING_PAYMENT' END WHERE id=? AND (stripe_session_id IS NULL OR stripe_session_id=?)`)
      .bind(result.id, result.url, result.expires_at, row.id, result.id)
      .run();
    const final = await getOrder(db, session, { order_id: row.id });
    return final.ok ? { ...final, replayed } : final;
  } catch {
    return paymentStorageFailure();
  }
}
