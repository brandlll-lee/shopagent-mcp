import Stripe from "stripe";
import { z } from "zod";
import { databaseSpan } from "../telemetry/trace";
import { type PaymentConfig, paymentFailure } from "./contracts";
import { type OrderRow, orderRowSchema } from "./service";

export async function paymentWebhook(
  request: Request,
  db: D1Database,
  config: PaymentConfig,
  requestId: string = crypto.randomUUID(),
): Promise<Response> {
  if (request.method !== "POST")
    return new Response("Method not allowed", {
      status: 405,
      headers: { Allow: "POST" },
    });
  if (!config.STRIPE_WEBHOOK_SECRET)
    return Response.json(
      paymentFailure(
        "PAYMENT_CONFIGURATION_REQUIRED",
        "Webhook verification is unavailable.",
        "Configure the endpoint signing secret.",
      ),
      { status: 503 },
    );
  const length = Number(request.headers.get("content-length"));
  if (length > 262144)
    return new Response("Payload too large", { status: 413 });
  let payload = "";
  if (request.body) {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 262144) {
        await reader.cancel();
        return new Response("Payload too large", { status: 413 });
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const c of chunks) {
      bytes.set(c, offset);
      offset += c.length;
    }
    payload = new TextDecoder().decode(bytes);
  }
  let event: Stripe.Event;
  try {
    const stripe = new Stripe("sk_test_signature");
    event = await stripe.webhooks.constructEventAsync(
      payload,
      request.headers.get("stripe-signature") ?? "",
      config.STRIPE_WEBHOOK_SECRET,
      300,
      Stripe.createSubtleCryptoProvider(),
    );
    if (event.livemode !== false || !event.id || event.id.length > 200)
      throw new Error("Invalid event");
  } catch {
    return new Response("Invalid webhook signature or event", { status: 400 });
  }
  if (
    !["checkout.session.completed", "checkout.session.expired"].includes(
      event.type,
    )
  )
    return Response.json({ ok: true, ignored: true });
  const parsedSession = z
    .object({
      id: z.string(),
      metadata: z.record(z.string(), z.string()).nullable(),
      client_reference_id: z.string().nullable(),
      livemode: z.boolean(),
      currency: z.string().nullable(),
      amount_total: z.number().nullable(),
      payment_status: z.string(),
      status: z.string().nullable(),
    })
    .safeParse(event.data.object);
  if (!parsedSession.success)
    return new Response("Invalid payment event", { status: 400 });
  const session = parsedSession.data;
  try {
    const id = session.metadata?.order_id;
    if (
      !id ||
      id !== session.client_reference_id ||
      !/^cs_test_/.test(session.id) ||
      session.livemode !== false ||
      session.currency !== "sgd"
    )
      return new Response("Payment facts do not match", { status: 400 });
    const rawRow = await db
      .prepare("SELECT * FROM payment_orders WHERE id=?")
      .bind(id)
      .first();
    const row = rawRow ? orderRowSchema.parse(rawRow) : null;
    if (
      !row ||
      row.total !== session.amount_total ||
      (row.stripe_session_id && row.stripe_session_id !== session.id)
    )
      return new Response("Payment facts do not match", { status: 400 });
    databaseSpan(db)?.link(row.origin_trace_id, row.origin_span_id);
    const paid =
      event.type === "checkout.session.completed" &&
      session.payment_status === "paid" &&
      session.status === "complete";
    const expired =
      event.type === "checkout.session.expired" &&
      session.status === "expired" &&
      session.payment_status === "unpaid";
    if (!paid && !expired) return Response.json({ ok: true, ignored: true });
    const now = Math.floor(Date.now() / 1000);
    const results = await db.batch<{ state: OrderRow["state"] }>([
      db
        .prepare(`UPDATE payment_orders SET stripe_session_id=COALESCE(stripe_session_id,?),
        state=CASE WHEN state='PAID' THEN 'PAID' ELSE ? END,
        paid_at=CASE WHEN ?=1 THEN COALESCE(paid_at,?) ELSE paid_at END
        WHERE id=? AND (stripe_session_id IS NULL OR stripe_session_id=?) AND NOT EXISTS(SELECT 1 FROM payment_events WHERE id=?)`)
        .bind(
          session.id,
          paid ? "PAID" : "EXPIRED",
          paid ? 1 : 0,
          now,
          id,
          session.id,
          event.id,
        ),
      db
        .prepare(
          "INSERT OR IGNORE INTO payment_events(id,order_id,type,stripe_session_id,received_at) VALUES (?,?,?,?,?)",
        )
        .bind(event.id, id, event.type, session.id, now),
      db.prepare("SELECT state FROM payment_orders WHERE id=?").bind(id),
      db
        .prepare(
          "UPDATE carts SET state='CLOSED' WHERE id=? AND checkout_id=? AND EXISTS(SELECT 1 FROM payment_orders WHERE id=? AND state IN ('PAID','EXPIRED'))",
        )
        .bind(row.cart_id, row.checkout_id, id),
    ]);
    try {
      console.info(
        JSON.stringify({
          event: "payment_event",
          request_id: requestId,
          stripe_event_id: event.id,
          order_id: id,
          payment_state: results[2].results[0]?.state,
          replayed: results[1].meta.changes === 0,
        }),
      );
    } catch {
      // Logging cannot change the committed payment state.
    }
    return Response.json({ ok: true });
  } catch {
    return new Response("Payment event storage unavailable", { status: 503 });
  }
}
