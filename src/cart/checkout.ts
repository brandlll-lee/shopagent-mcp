import { z } from "zod";
import { catalogTerms } from "../catalog/service";
import { databaseSpan } from "../telemetry/trace";
import {
  type CartOperation,
  type CheckoutRow,
  cartFailure,
  cartSchema,
  checkoutInputSchema,
  checkoutReadSchema,
  checkoutRowSchema,
  checkoutSchema,
  detailsUpdateSchema,
  normalizeDetails,
  recordedCartItemsSchema,
  recordedCheckoutSchema,
} from "./contracts";
import { checkoutDecision } from "./lifecycle";
import {
  cartFactsSql,
  expireDrafts,
  inputFailure,
  makeQuote,
  missingResource,
  ownerFailure,
  readCartState,
  storageFailure,
} from "./service";
import { digest } from "./session";

export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object")
    return `{${Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
      .join(",")}}`;
  return JSON.stringify(value) ?? "null";
}
export async function loadCheckout(
  db: D1Database,
  session: string,
  id: string,
) {
  const row = await db
    .prepare("SELECT * FROM checkouts WHERE id=? AND session_id=?")
    .bind(id, session)
    .first();
  return row ? checkoutRowSchema.parse(row) : null;
}
export async function checkoutView(db: D1Database, row: CheckoutRow) {
  if (row.schema_version !== 2) return historicalCheckout(row);
  const snapshot = recordedCheckoutSchema.parse(JSON.parse(row.snapshot));
  const state = await readCartState(db, row.session_id, row.cart_id);
  const current =
    row.status === "PAYMENT_FROZEN" ||
    (row.status === "ACTIVE" &&
      state?.cart.version === row.cart_version &&
      state.facts === row.facts);
  const approval =
    row.status === "ACTIVE" && current && snapshot.details !== null
      ? await db
          .prepare(
            "SELECT confirmed_at FROM buyer_reviews WHERE checkout_id=? AND snapshot_digest=? AND expires_at>? AND confirmed_at IS NOT NULL",
          )
          .bind(row.id, row.snapshot_digest, Math.floor(Date.now() / 1000))
          .first()
      : null;
  return checkoutSchema.parse({
    ...snapshot,
    status: row.status,
    details_version: row.details_version,
    snapshot_digest: row.snapshot_digest,
    expires_at: row.expires_at,
    validity: current ? "CURRENT" : "STALE",
    next_action:
      !current && row.status === "ACTIVE"
        ? "REBUILD_CHECKOUT"
        : checkoutDecision(
            row.status,
            snapshot.details !== null,
            approval !== null,
          ).kind,
  });
}
export function historicalCheckout(row: CheckoutRow) {
  const old = z
    .object({
      dataset_version: z.string(),
      cart: z
        .object({
          items: recordedCartItemsSchema,
          merchandise_subtotal: z.number().nullable(),
        })
        .passthrough(),
    })
    .parse(JSON.parse(row.snapshot));
  const total = old.cart.merchandise_subtotal ?? 0;
  const cart = cartSchema.parse({
    ...old.cart,
    cart_id: row.cart_id,
    version: Math.max(1, row.cart_version),
    state: row.status === "PAYMENT_FROZEN" ? "LOCKED" : "OPEN",
    checkout_id: row.id,
    issues: [],
    currency: "SGD",
    money_unit: "cents",
    offer_source: "simulated",
    shipping: null,
    tax: null,
    payable_total: null,
  });
  return checkoutSchema.parse({
    checkout_id: row.id,
    cart_id: row.cart_id,
    cart_version: row.cart_version,
    status: row.status,
    details_version: row.details_version,
    details: null,
    validity: row.status === "PAYMENT_FROZEN" ? "CURRENT" : "STALE",
    snapshot_digest: row.snapshot_digest,
    dataset_version: old.dataset_version,
    cart,
    quote: {
      cart_id: row.cart_id,
      version: cart.version,
      items: cart.items,
      currency: "SGD",
      money_unit: "cents",
      merchandise_subtotal: total,
      shipping: 0,
      tax: 0,
      total,
      simulated: true,
      stock_reserved: false,
    },
    payment_quote: {
      currency: "SGD",
      money_unit: "cents",
      shipping: 0,
      tax: 0,
      payable_total: total,
      policy: "sg-demo-v1",
      simulated: true,
    },
    expires_at: row.expires_at,
    next_action:
      row.status === "PAYMENT_FROZEN" ? "PAYMENT_FROZEN" : "REBUILD_CHECKOUT",
  });
}
export async function getCheckout(
  db: D1Database,
  session: string | null,
  raw: unknown,
) {
  if (!session) return ownerFailure();
  const p = checkoutReadSchema.safeParse(raw);
  if (!p.success) return inputFailure();
  try {
    let row = await loadCheckout(db, session, p.data.checkout_id);
    if (!row) return missingResource();
    await expireDrafts(db, row.cart_id);
    row = await loadCheckout(db, session, row.id);
    return row
      ? { ok: true as const, checkout: await checkoutView(db, row) }
      : missingResource();
  } catch (e) {
    return storageFailure(e);
  }
}
export async function createCheckout({ db, session, raw }: CartOperation) {
  if (!session) return ownerFailure();
  const p = checkoutInputSchema.safeParse(raw);
  if (!p.success)
    return cartFailure(
      p.error.issues.some((i) => i.path[0] === "details")
        ? "invalid_delivery_details"
        : "invalid_input",
      "Checkout arguments are invalid.",
      "Use the latest quote and buyer-supplied details.",
      { fields: p.error.issues.map((i) => i.path.join(".")) },
    );
  const input = {
      ...p.data,
      details: p.data.details ? normalizeDetails(p.data.details) : undefined,
    },
    key = await digest(input.idempotency_key);
  const fingerprint = await digest(
    canonical({
      cart_id: input.cart_id,
      version: input.version,
      expected_total: input.expected_total,
      details: input.details ?? null,
    }),
  );
  const replay = async () => {
    const rawRow = await db
      .prepare("SELECT * FROM checkouts WHERE session_id=? AND key_digest=?")
      .bind(session, key)
      .first();
    if (!rawRow) return null;
    const row = checkoutRowSchema.parse(rawRow);
    if (row.fingerprint !== fingerprint || row.cart_id !== input.cart_id)
      return cartFailure(
        "idempotency_conflict",
        "The action key is bound to different arguments.",
        "Reuse its original arguments. A separate purchase needs its own cart and action.",
      );
    return {
      ok: true as const,
      replayed: true,
      checkout: await checkoutView(db, row),
    };
  };
  try {
    if (!(await readCartState(db, session, input.cart_id)))
      return missingResource();
    const previous = await replay();
    if (previous) return previous;
    await expireDrafts(db, input.cart_id);
    const state = await readCartState(db, session, input.cart_id);
    if (!state) return missingResource();
    const c = state.cart;
    const previousDraft =
      c.state === "LOCKED" && c.checkout_id
        ? await loadCheckout(db, session, c.checkout_id)
        : null;
    let details: z.infer<typeof recordedCheckoutSchema>["details"] =
      input.details ?? null;
    const now = Math.floor(Date.now() / 1000);
    let replacing = false;
    if (
      previousDraft?.schema_version === 2 &&
      previousDraft.status === "ACTIVE" &&
      previousDraft.expires_at > now &&
      previousDraft.cart_version === c.version
    ) {
      const saved = recordedCheckoutSchema.parse(
        JSON.parse(previousDraft.snapshot),
      );
      const packageFacts = (items: typeof c.items) =>
        items.map(({ unit_price, line_total, ...facts }) => facts);
      replacing =
        canonical(packageFacts(saved.cart.items)) ===
          canonical(packageFacts(c.items)) &&
        saved.cart.items.some(
          (item, index) => item.unit_price !== c.items[index]?.unit_price,
        ) &&
        (!input.details ||
          canonical(input.details) === canonical(saved.details)) &&
        !(await db
          .prepare("SELECT id FROM payment_orders WHERE cart_id=? LIMIT 1")
          .bind(c.cart_id)
          .first());
      if (replacing) details = saved.details;
    }
    if (c.state !== "OPEN" && !replacing)
      return cartFailure(
        c.state === "CLOSED" ? "cart_closed" : "cart_locked",
        "This cart already belongs to a purchase.",
        "Read its checkout. A price-only change permits a new checkout on this cart with the current quote and a new action key.",
        { current_cart: c },
      );
    if (c.version !== input.version)
      return cartFailure(
        "cart_changed",
        "The cart changed.",
        "Read current items and quote before retrying.",
        { current_cart: c },
      );
    const quoted = makeQuote(c);
    if (!quoted.ok) return quoted;
    if (quoted.quote.total !== input.expected_total)
      return cartFailure(
        "total_changed",
        "The delivered total changed.",
        "Show the current quote to the buyer before proceeding.",
      );
    const terms = await catalogTerms(db),
      id = crypto.randomUUID(),
      expiry = Math.floor(Date.now() / 1000) + 86400;
    const snapshot = canonical({
      checkout_id: id,
      cart_id: c.cart_id,
      cart_version: c.version,
      status: "ACTIVE",
      details_version: details ? 1 : 0,
      details,
      validity: "CURRENT",
      snapshot_digest: "",
      dataset_version: terms.dataset_version,
      cart: c,
      quote: quoted.quote,
      payment_quote: {
        currency: "SGD",
        money_unit: "cents",
        shipping: 0,
        tax: 0,
        payable_total: quoted.quote.total,
        policy: "sg-demo-v1",
        simulated: true,
      },
      expires_at: expiry,
      next_action: details ? "NEEDS_BUYER_APPROVAL" : "NEEDS_DETAILS",
    });
    const hash = await digest(snapshot);
    const claim =
      replacing && previousDraft
        ? db
            .prepare(
              `UPDATE carts SET checkout_id=?,last_mutation=? WHERE id=? AND session_id=? AND state='LOCKED' AND checkout_id=? AND version=? AND (${cartFactsSql})=? AND EXISTS(SELECT 1 FROM checkouts WHERE id=? AND session_id=? AND cart_id=carts.id AND status='ACTIVE' AND schema_version=2 AND cart_version=carts.version AND snapshot_digest=? AND expires_at>?) AND NOT EXISTS(SELECT 1 FROM payment_orders WHERE cart_id=carts.id)`,
            )
            .bind(
              id,
              id,
              c.cart_id,
              session,
              previousDraft.id,
              input.version,
              c.cart_id,
              state.facts,
              previousDraft.id,
              session,
              previousDraft.snapshot_digest,
              now,
            )
        : db
            .prepare(
              `UPDATE carts SET state='LOCKED',checkout_id=?,last_mutation=? WHERE id=? AND session_id=? AND state='OPEN' AND version=? AND (${cartFactsSql})=?`,
            )
            .bind(
              id,
              id,
              c.cart_id,
              session,
              input.version,
              c.cart_id,
              state.facts,
            );
    const replacementWrites =
      replacing && previousDraft
        ? [
            db
              .prepare(
                "UPDATE checkouts SET status='SUPERSEDED' WHERE id=? AND EXISTS(SELECT 1 FROM carts WHERE id=? AND checkout_id=? AND last_mutation=?)",
              )
              .bind(previousDraft.id, c.cart_id, id, id),
            db
              .prepare(
                "DELETE FROM buyer_reviews WHERE checkout_id=? AND EXISTS(SELECT 1 FROM carts WHERE id=? AND checkout_id=? AND last_mutation=?)",
              )
              .bind(previousDraft.id, c.cart_id, id, id),
          ]
        : [];
    const results = await db.batch([
      claim,
      ...replacementWrites,
      db
        .prepare(
          `INSERT INTO checkouts(id,session_id,cart_id,cart_version,snapshot,snapshot_digest,facts,key_digest,fingerprint,status,details_version,expires_at,schema_version,origin_trace_id,origin_span_id) SELECT ?,?,?,?,?,?,?,?,?,'ACTIVE',?,?,2,?,? FROM carts WHERE id=? AND checkout_id=? AND last_mutation=?`,
        )
        .bind(
          id,
          session,
          c.cart_id,
          c.version,
          snapshot,
          hash,
          state.facts,
          key,
          fingerprint,
          details ? 1 : 0,
          expiry,
          databaseSpan(db)?.trace_id ?? null,
          databaseSpan(db)?.span_id ?? null,
          c.cart_id,
          id,
          id,
        ),
    ]);
    if (!results[0].meta.changes) {
      const raced = await replay();
      if (raced) return raced;
      const latest = await readCartState(db, session, c.cart_id);
      return cartFailure(
        latest?.cart.state === "LOCKED" ? "cart_locked" : "cart_changed",
        "The cart changed during checkout.",
        "Read the cart and its current checkout.",
        latest ? { current_cart: latest.cart } : {},
      );
    }
    const result = await getCheckout(db, session, { checkout_id: id });
    return result.ok ? { ...result, replayed: false } : result;
  } catch (e) {
    try {
      const previous = await replay();
      if (previous) return previous;
    } catch {
      return storageFailure(e);
    }
    return storageFailure(e);
  }
}
export async function setCheckoutDetails({ db, session, raw }: CartOperation) {
  if (!session) return ownerFailure();
  const p = detailsUpdateSchema.safeParse(raw);
  if (!p.success)
    return cartFailure(
      "invalid_delivery_details",
      "Delivery details are incomplete or invalid.",
      "Ask the buyer for missing fields.",
      { fields: p.error.issues.map((i) => i.path.join(".")) },
    );
  try {
    const current = await getCheckout(db, session, {
      checkout_id: p.data.checkout_id,
    });
    if (!current.ok) return current;
    const c = current.checkout;
    if (c.status !== "ACTIVE")
      return cartFailure(
        c.status === "EXPIRED"
          ? "checkout_expired"
          : c.status === "SUPERSEDED"
            ? "checkout_superseded"
            : "checkout_locked",
        "This checkout cannot be edited.",
        "Read the current checkout.",
      );
    if (c.details_version !== p.data.details_version)
      return cartFailure(
        "details_changed",
        "Delivery details changed.",
        "Read the checkout before editing.",
        { details_version: c.details_version },
      );
    if (canonical(c.details) === canonical(normalizeDetails(p.data.details)))
      return current;
    const next = {
      ...c,
      details: normalizeDetails(p.data.details),
      details_version: c.details_version + 1,
      snapshot_digest: "",
      next_action: "NEEDS_BUYER_APPROVAL",
    };
    const snapshot = canonical(next),
      hash = await digest(snapshot),
      now = Math.floor(Date.now() / 1000);
    const result = await db.batch([
      db
        .prepare(
          `UPDATE checkouts SET snapshot=?,snapshot_digest=?,details_version=details_version+1 WHERE id=? AND session_id=? AND details_version=? AND status='ACTIVE' AND expires_at>? AND NOT EXISTS(SELECT 1 FROM payment_orders p WHERE p.checkout_id=checkouts.id)`,
        )
        .bind(snapshot, hash, c.checkout_id, session, c.details_version, now),
      db
        .prepare(
          `DELETE FROM buyer_reviews WHERE checkout_id=? AND EXISTS(SELECT 1 FROM checkouts WHERE id=? AND snapshot_digest=?)`,
        )
        .bind(c.checkout_id, c.checkout_id, hash),
    ]);
    if (!result[0].meta.changes)
      return cartFailure(
        "details_changed",
        "Checkout changed during the edit.",
        "Read current details before retrying.",
      );
    return getCheckout(db, session, { checkout_id: c.checkout_id });
  } catch (e) {
    return storageFailure(e);
  }
}
