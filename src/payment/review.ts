import { getCheckout } from "../cart/checkout";
import { cartFactsSql } from "../cart/service";
import { digest } from "../cart/session";
import { databaseSpan } from "../telemetry/trace";
import {
  confirmationSchema,
  paymentFailure,
  paymentStorageFailure,
  reviewTokenSchema,
} from "./contracts";

export async function createBuyerReview(db: D1Database, checkoutId: string) {
  const row = await db
    .prepare("SELECT session_id FROM checkouts WHERE id=?")
    .bind(checkoutId)
    .first<{ session_id: string }>();
  if (!row) throw new Error("A current checkout is required.");
  const result = await getCheckout(db, row.session_id, {
    checkout_id: checkoutId,
  });
  if (
    !result.ok ||
    result.checkout.status !== "ACTIVE" ||
    result.checkout.validity !== "CURRENT" ||
    !result.checkout.details
  )
    throw new Error("Current complete checkout details are required.");
  const c = result.checkout,
    token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  const expiry = Math.min(c.expires_at, Math.floor(Date.now() / 1000) + 900);
  await db
    .prepare(
      `INSERT INTO buyer_reviews(checkout_id,token_digest,snapshot_digest,expires_at,confirmed_at) SELECT id,?,?,?,NULL FROM checkouts WHERE id=? AND status='ACTIVE' AND snapshot_digest=? AND NOT EXISTS(SELECT 1 FROM payment_orders WHERE checkout_id=checkouts.id) ON CONFLICT(checkout_id) DO UPDATE SET token_digest=excluded.token_digest,snapshot_digest=excluded.snapshot_digest,expires_at=excluded.expires_at WHERE buyer_reviews.confirmed_at IS NULL`,
    )
    .bind(
      await digest(token),
      c.snapshot_digest,
      expiry,
      checkoutId,
      c.snapshot_digest,
    )
    .run();
  const stored = await db
    .prepare("SELECT token_digest FROM buyer_reviews WHERE checkout_id=?")
    .bind(checkoutId)
    .first("token_digest");
  if (stored !== (await digest(token)))
    throw new Error("The checkout changed or is already approved.");
  return { token, expires_at: expiry };
}
export async function readBuyerReview(
  db: D1Database,
  checkoutId: string,
  token: string,
) {
  if (!reviewTokenSchema.safeParse({ token }).success)
    return paymentFailure(
      "REVIEW_UNAVAILABLE",
      "The review is unavailable.",
      "Ask the operator for a current link.",
    );
  try {
    const row = await db
      .prepare(
        `SELECT c.session_id,r.confirmed_at,c.origin_trace_id,c.origin_span_id FROM buyer_reviews r JOIN checkouts c ON c.id=r.checkout_id WHERE r.checkout_id=? AND r.token_digest=? AND r.expires_at>? AND r.snapshot_digest=c.snapshot_digest AND c.status='ACTIVE'`,
      )
      .bind(checkoutId, await digest(token), Math.floor(Date.now() / 1000))
      .first<{
        session_id: string;
        confirmed_at: number | null;
        origin_trace_id: string | null;
        origin_span_id: string | null;
      }>();
    if (!row)
      return paymentFailure(
        "REVIEW_UNAVAILABLE",
        "The review is unavailable or expired.",
        "Ask the operator for a current link.",
      );
    databaseSpan(db)?.link(row.origin_trace_id, row.origin_span_id);
    const result = await getCheckout(db, row.session_id, {
      checkout_id: checkoutId,
    });
    return result.ok
      ? { ...result, confirmed: row.confirmed_at !== null }
      : result;
  } catch {
    return paymentStorageFailure();
  }
}
export async function confirmBuyerReview(
  db: D1Database,
  checkoutId: string,
  raw: unknown,
) {
  const p = confirmationSchema.safeParse(raw);
  if (!p.success)
    return paymentFailure(
      "INVALID_INPUT",
      "Confirmation fields are invalid.",
      "Use the displayed digest and total.",
    );
  const result = await readBuyerReview(db, checkoutId, p.data.token);
  if (!result.ok) return result;
  const c = result.checkout;
  if (c.validity !== "CURRENT" || c.status !== "ACTIVE" || !c.details)
    return paymentFailure(
      "STALE_CHECKOUT",
      "The checkout changed.",
      "Read the current checkout and review it.",
    );
  if (
    c.snapshot_digest !== p.data.snapshot_digest ||
    c.quote.total !== p.data.expected_total
  )
    return paymentFailure(
      "QUOTE_MISMATCH",
      "The displayed quote does not match.",
      "Read the current review.",
    );
  try {
    const now = Math.floor(Date.now() / 1000);
    const r = await db
      .prepare(
        `UPDATE buyer_reviews SET confirmed_at=COALESCE(confirmed_at,?) WHERE checkout_id=? AND token_digest=? AND snapshot_digest=? AND expires_at>? AND EXISTS(SELECT 1 FROM checkouts c JOIN carts t ON t.id=c.cart_id WHERE c.id=buyer_reviews.checkout_id AND c.status='ACTIVE' AND c.expires_at>? AND t.state='LOCKED' AND t.checkout_id=c.id AND t.version=c.cart_version AND c.snapshot_digest=buyer_reviews.snapshot_digest AND (${cartFactsSql.replaceAll("i.cart_id=?", "i.cart_id=c.cart_id")})=c.facts AND NOT EXISTS(SELECT 1 FROM payment_orders p WHERE p.checkout_id=c.id))`,
      )
      .bind(
        now,
        checkoutId,
        await digest(p.data.token),
        p.data.snapshot_digest,
        now,
        now,
      )
      .run();
    if (!r.meta.changes)
      return paymentFailure(
        "STALE_CHECKOUT",
        "Checkout changed before approval.",
        "Read the current review.",
      );
    return {
      ok: true as const,
      confirmed: true as const,
      checkout_id: checkoutId,
      snapshot_digest: c.snapshot_digest,
    };
  } catch {
    return paymentStorageFailure();
  }
}
