import type Stripe from "stripe";
import { z } from "zod";
import { canonical, getCheckout } from "../cart/checkout";
import { cartIdSchema, detailsVersionSchema } from "../cart/contracts";
import { cartFactsSql } from "../cart/service";
import { digest } from "../cart/session";
import { databaseSpan } from "../telemetry/trace";
import {
  orderIdSchema,
  orderInputSchema,
  orderSchema,
  type PaymentConfig,
  paymentFailure,
  paymentInputSchema,
  paymentStorageFailure,
} from "./contracts";
import { appUrl, stripeClient } from "./stripe";

export const orderRowSchema = z.object({
  id: orderIdSchema,
  session_id: z.string(),
  checkout_id: z.string(),
  cart_id: cartIdSchema,
  details_version: detailsVersionSchema,
  schema_version: z.number().int(),
  key_digest: z.string(),
  fingerprint: z.string(),
  snapshot: z.string(),
  snapshot_digest: z.string(),
  total: z.number().int(),
  app_url: z.string(),
  created_at: z.number().int(),
  state: orderSchema.shape.state,
  stripe_session_id: z.string().nullable(),
  payment_url: z.string().nullable(),
  expires_at: z.number().int().nullable(),
  paid_at: z.number().int().nullable(),
  origin_trace_id: z.string().nullable(),
  origin_span_id: z.string().nullable(),
});
export type OrderRow = z.infer<typeof orderRowSchema>;
const frozenItems = z.object({
  cart: z.object({ items: z.array(orderSchema.shape.items.element) }),
});
export function orderView(row: OrderRow) {
  const snapshot = frozenItems.parse(JSON.parse(row.snapshot));
  return orderSchema.parse({
    id: row.id,
    order_id: row.id,
    cart_id: row.cart_id,
    checkout_id: row.checkout_id,
    details_version: row.details_version,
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
    items: snapshot.cart.items,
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
      "unauthenticated",
      "A session credential is required.",
      "Connect with your session credential.",
    );
  const p = orderInputSchema.safeParse(raw);
  if (!p.success)
    return paymentFailure(
      "invalid_input",
      "Order arguments are invalid.",
      "Use a returned order ID.",
    );
  try {
    const row = await db
      .prepare("SELECT * FROM payment_orders WHERE id=? AND session_id=?")
      .bind(p.data.order_id, session)
      .first();
    return row
      ? { ok: true as const, order: orderView(orderRowSchema.parse(row)) }
      : paymentFailure(
          "resource_not_found",
          "The order is unavailable.",
          "Use an owned order ID.",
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
      "unauthenticated",
      "A session credential is required.",
      "Connect with your session credential.",
    );
  const p = paymentInputSchema.safeParse(raw);
  if (!p.success)
    return paymentFailure(
      "invalid_input",
      "Payment arguments are invalid.",
      "Use checkout ID, details version, total and an action key.",
    );
  const input = p.data,
    keyDigest = await digest(input.idempotency_key);
  const fingerprint = await digest(
    canonical({
      checkout_id: input.checkout_id,
      details_version: input.details_version,
      expected_total: input.expected_total,
    }),
  );
  const find = async () => {
    const value = await db
      .prepare(
        "SELECT * FROM payment_orders WHERE session_id=? AND (key_digest=? OR checkout_id=?)",
      )
      .bind(session, keyDigest, input.checkout_id)
      .first();
    return value ? orderRowSchema.parse(value) : null;
  };
  let row: OrderRow | null = null,
    replayed = true;
  try {
    const ownership = await db
      .prepare("SELECT id FROM checkouts WHERE id=? AND session_id=?")
      .bind(input.checkout_id, session)
      .first();
    if (!ownership)
      return paymentFailure(
        "resource_not_found",
        "The checkout is unavailable.",
        "Use an owned checkout ID.",
      );
    row = await find();
    if (!row) {
      const result = await getCheckout(db, session, {
        checkout_id: input.checkout_id,
      });
      if (!result.ok) return result;
      const c = result.checkout;
      if (c.status !== "ACTIVE" || c.validity !== "CURRENT") {
        if (await find())
          return preparePayment(db, session, raw, config, provider);
        return paymentFailure(
          c.status === "EXPIRED" ? "checkout_expired" : "STALE_CHECKOUT",
          "The checkout is no longer current.",
          "Read the current cart and checkout.",
        );
      }
      if (c.details_version !== input.details_version)
        return paymentFailure(
          "details_changed",
          "Details changed.",
          "Read and confirm the current details version.",
        );
      if (!c.details)
        return paymentFailure(
          "invalid_delivery_details",
          "Complete delivery details are required.",
          "Ask the buyer for missing fields.",
        );
      if (c.quote.total !== input.expected_total)
        return paymentFailure(
          "total_changed",
          "The total changed.",
          "Review the current total.",
        );
      const now = Math.floor(Date.now() / 1000);
      const approval = await db
        .prepare(
          "SELECT confirmed_at FROM buyer_reviews WHERE checkout_id=? AND snapshot_digest=? AND expires_at>? AND confirmed_at IS NOT NULL",
        )
        .bind(c.checkout_id, c.snapshot_digest, now)
        .first();
      if (!approval)
        return paymentFailure(
          "BUYER_APPROVAL_REQUIRED",
          "Independent buyer approval is required.",
          "Ask the operator for the buyer review link.",
        );
      const stripe = provider ?? stripeClient(config);
      if (!stripe || !/^(?:sk|rk)_test_/.test(config.STRIPE_SECRET_KEY ?? ""))
        return paymentFailure(
          "PAYMENT_CONFIGURATION_REQUIRED",
          "Test payment configuration is unavailable.",
          "Ask the operator to configure Stripe Sandbox.",
        );
      const id = crypto.randomUUID();
      try {
        const writes = await db.batch([
          db
            .prepare(
              `INSERT INTO payment_orders(id,session_id,checkout_id,cart_id,details_version,schema_version,key_digest,fingerprint,snapshot,snapshot_digest,total,app_url,created_at,state,origin_trace_id,origin_span_id) SELECT ?,c.session_id,c.id,c.cart_id,c.details_version,2,?,?,c.snapshot,c.snapshot_digest,?,?,?,'PREPARING_PAYMENT',?,? FROM checkouts c JOIN carts t ON t.id=c.cart_id JOIN buyer_reviews r ON r.checkout_id=c.id WHERE c.id=? AND c.session_id=? AND c.status='ACTIVE' AND c.expires_at>? AND c.details_version=? AND c.snapshot_digest=? AND t.version=c.cart_version AND t.state='LOCKED' AND t.checkout_id=c.id AND (${cartFactsSql.replaceAll("i.cart_id=?", "i.cart_id=c.cart_id")})=c.facts AND r.snapshot_digest=c.snapshot_digest AND r.confirmed_at IS NOT NULL AND r.expires_at>?`,
            )
            .bind(
              id,
              keyDigest,
              fingerprint,
              input.expected_total,
              appUrl(config),
              now,
              databaseSpan(db)?.trace_id ?? null,
              databaseSpan(db)?.span_id ?? null,
              c.checkout_id,
              session,
              now,
              input.details_version,
              c.snapshot_digest,
              now,
            ),
          db
            .prepare(
              "UPDATE checkouts SET status='PAYMENT_FROZEN' WHERE id=? AND EXISTS(SELECT 1 FROM payment_orders WHERE id=? AND checkout_id=checkouts.id)",
            )
            .bind(c.checkout_id, id),
        ]);
        if (!writes[0].meta.changes) {
          if (await find())
            return preparePayment(db, session, raw, config, provider);
          return paymentFailure(
            "STALE_CHECKOUT",
            "Checkout changed before payment preparation.",
            "Read and review the current checkout.",
          );
        }
        replayed = false;
      } catch {
        row = await find();
        if (!row) return paymentStorageFailure();
      }
      row = await find();
    }
    if (!row) return paymentStorageFailure();
    const expectedFingerprint =
      row.schema_version === 1
        ? await digest(
            JSON.stringify({
              checkout_id: input.checkout_id,
              snapshot_digest: row.snapshot_digest,
              expected_total: input.expected_total,
              idempotency_key: input.idempotency_key,
            }),
          )
        : fingerprint;
    if (
      row.fingerprint !== expectedFingerprint ||
      row.checkout_id !== input.checkout_id ||
      row.key_digest !== keyDigest ||
      row.details_version !== input.details_version
    )
      return paymentFailure(
        "idempotency_conflict",
        "The action or checkout is bound to different payment arguments.",
        "Retry its original input. A separate purchase needs a new cart.",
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
        "Ask the operator to reconcile this existing order.",
      );
    const stripe = provider ?? stripeClient(config);
    if (!stripe || !/^(?:sk|rk)_test_/.test(config.STRIPE_SECRET_KEY ?? ""))
      return paymentFailure(
        "PAYMENT_CONFIGURATION_REQUIRED",
        "Test configuration is unavailable.",
        "Configure Stripe Sandbox.",
      );
    const frozen = frozenItems.parse(JSON.parse(row.snapshot));
    let result: Stripe.Response<Stripe.Checkout.Session>;
    const providerSpan = databaseSpan(db)?.child(
      "stripe.checkout.sessions.create",
      "stripe",
      "client",
    );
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
              unit_amount: i.unit_price,
              product_data: { name: i.name },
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
      providerSpan?.finish("success", {
        order_id: row.id,
        ...(result.lastResponse?.requestId
          ? { stripe_request_id: result.lastResponse.requestId }
          : {}),
      });
    } catch {
      providerSpan?.finish(
        "uncertain",
        { order_id: row.id },
        "provider_uncertain",
      );
      await db
        .prepare(
          "UPDATE payment_orders SET state='PAYMENT_UNCERTAIN' WHERE id=? AND state='PREPARING_PAYMENT'",
        )
        .bind(row.id)
        .run();
      return paymentFailure(
        "PAYMENT_UNCERTAIN",
        "The payment preparation result is uncertain.",
        "Retry the identical action key and arguments.",
      );
    }
    await db
      .prepare(
        "UPDATE payment_orders SET stripe_session_id=COALESCE(stripe_session_id,?),payment_url=?,expires_at=?,state=CASE WHEN state IN ('PAID','EXPIRED') THEN state ELSE 'PENDING_PAYMENT' END WHERE id=? AND (stripe_session_id IS NULL OR stripe_session_id=?)",
      )
      .bind(result.id, result.url, result.expires_at, row.id, result.id)
      .run();
    const final = await getOrder(db, session, { order_id: row.id });
    return final.ok ? { ...final, replayed } : final;
  } catch {
    return paymentStorageFailure();
  }
}
