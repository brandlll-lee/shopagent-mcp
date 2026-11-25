import { getCheckout } from "../cart/checkout";
import { cartFactsSql } from "../cart/service";
import { digest } from "../cart/session";
import {
  confirmationSchema,
  paymentFailure,
  paymentStorageFailure,
  reviewTokenSchema,
} from "./contracts";

export async function createBuyerReview(db: D1Database, checkoutId: string) {
  const row = await db
    .prepare("SELECT snapshot,snapshot_digest FROM checkouts WHERE id=?")
    .bind(checkoutId)
    .first<{ snapshot: string; snapshot_digest: string }>();
  if (!row || !JSON.parse(row.snapshot).payment_quote)
    throw new Error("A current payable checkout is required.");
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const expires = Math.floor(Date.now() / 1000) + 900;
  await db
    .prepare(`INSERT INTO buyer_reviews VALUES (?,?,?,?,NULL)
    ON CONFLICT(checkout_id) DO UPDATE SET token_digest=excluded.token_digest,expires_at=excluded.expires_at
    WHERE buyer_reviews.confirmed_at IS NULL`)
    .bind(checkoutId, await digest(token), row.snapshot_digest, expires)
    .run();
  const saved = await db
    .prepare("SELECT token_digest FROM buyer_reviews WHERE checkout_id=?")
    .bind(checkoutId)
    .first("token_digest");
  if (saved !== (await digest(token)))
    throw new Error("This checkout was already approved.");
  return { token, expires_at: expires };
}

export async function readBuyerReview(
  db: D1Database,
  checkoutId: string,
  token: string,
) {
  if (!reviewTokenSchema.safeParse({ token }).success)
    return paymentFailure(
      "REVIEW_UNAVAILABLE",
      "The review link is unavailable.",
      "Ask the local operator for a fresh review link.",
    );
  try {
    const row = await db
      .prepare(`SELECT c.session_id,r.confirmed_at FROM buyer_reviews r JOIN checkouts c ON c.id=r.checkout_id
      WHERE r.checkout_id=? AND r.token_digest=? AND r.expires_at>?`)
      .bind(checkoutId, await digest(token), Math.floor(Date.now() / 1000))
      .first<{ session_id: string; confirmed_at: number | null }>();
    if (!row)
      return paymentFailure(
        "REVIEW_UNAVAILABLE",
        "The review link is unavailable or expired.",
        "Ask the local operator for a fresh review link.",
      );
    const result = await getCheckout(db, row.session_id, {
      checkout_id: checkoutId,
    });
    if (!result.ok) return result;
    return {
      ok: true as const,
      checkout: result.checkout,
      confirmed: row.confirmed_at !== null,
    };
  } catch {
    return paymentStorageFailure();
  }
}

export async function confirmBuyerReview(
  db: D1Database,
  checkoutId: string,
  raw: unknown,
) {
  const parsed = confirmationSchema.safeParse(raw);
  if (!parsed.success)
    return paymentFailure(
      "INVALID_INPUT",
      "Confirmation fields are invalid.",
      "Use the displayed digest and total.",
    );
  const input = parsed.data;
  const result = await readBuyerReview(db, checkoutId, input.token);
  if (!result.ok) return result;
  const c = result.checkout;
  if (c.validity !== "CURRENT")
    return paymentFailure(
      "STALE_CHECKOUT",
      "The checkout changed.",
      "Prepare and review a fresh checkout.",
    );
  if (
    !c.payment_quote ||
    c.snapshot_digest !== input.snapshot_digest ||
    c.payment_quote.payable_total !== input.expected_total
  )
    return paymentFailure(
      "QUOTE_MISMATCH",
      "The displayed quote does not match.",
      "Read the review again before approval.",
    );
  try {
    const now = Math.floor(Date.now() / 1000);
    const updated = await db
      .prepare(`UPDATE buyer_reviews SET confirmed_at=COALESCE(confirmed_at,?)
      WHERE checkout_id=? AND token_digest=? AND snapshot_digest=? AND expires_at>?
      AND EXISTS(SELECT 1 FROM checkouts c JOIN carts t ON t.session_id=c.session_id
        WHERE c.id=buyer_reviews.checkout_id AND t.version=c.cart_version AND (${cartFactsSql.replaceAll("i.session_id=?", "i.session_id=c.session_id")})=c.facts)`)
      .bind(
        now,
        checkoutId,
        await digest(input.token),
        input.snapshot_digest,
        now,
      )
      .run();
    if (!updated.meta.changes)
      return paymentFailure(
        "STALE_CHECKOUT",
        "The checkout changed before approval.",
        "Prepare and review a fresh checkout.",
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
