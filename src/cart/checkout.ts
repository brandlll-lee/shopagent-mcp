import { z } from "zod";
import { catalogTerms } from "../catalog/service";
import {
  addressSchema,
  type CartFailure,
  cartFailure,
  checkoutInputSchema,
  type checkoutReadResultSchema,
  checkoutReadSchema,
  checkoutSchema,
  type checkoutStartResultSchema,
  contactSchema,
} from "./contracts";
import { cartFactsSql, readCartState, storageFailure } from "./service";
import { digest } from "./session";

type CheckoutRow = {
  id: string;
  session_id: string;
  cart_version: number;
  snapshot: string;
  snapshot_digest: string;
  facts: string;
  key_digest: string;
  fingerprint: string;
};

async function checkoutResult(db: D1Database, row: CheckoutRow) {
  const [current, facts] = await db.batch([
    db
      .prepare("SELECT version FROM carts WHERE session_id=?")
      .bind(row.session_id),
    db.prepare(cartFactsSql).bind(row.session_id),
  ]);
  const version = (current.results[0] as { version: number } | undefined)
    ?.version;
  const currentFacts = Object.values(facts.results[0] ?? {})[0];
  return checkoutSchema.parse({
    ...JSON.parse(row.snapshot),
    snapshot_digest: row.snapshot_digest,
    validity:
      version === row.cart_version && currentFacts === row.facts
        ? "CURRENT"
        : "STALE",
  });
}

export async function getCheckout(
  db: D1Database,
  session: string | null,
  raw: unknown,
): Promise<z.infer<typeof checkoutReadResultSchema> | CartFailure> {
  if (!session)
    return cartFailure(
      "UNAUTHENTICATED",
      "A session credential is required.",
      "Connect with a provisioned bearer credential.",
    );
  const parsed = checkoutReadSchema.safeParse(raw);
  if (!parsed.success)
    return cartFailure(
      "INVALID_INPUT",
      "The checkout identifier is invalid.",
      "Use the ID returned by start_checkout.",
    );
  try {
    const row = await db
      .prepare("SELECT * FROM checkouts WHERE id=? AND session_id=?")
      .bind(parsed.data.checkout_id, session)
      .first<CheckoutRow>();
    return row
      ? { ok: true, checkout: await checkoutResult(db, row) }
      : cartFailure(
          "RESOURCE_NOT_FOUND",
          "The checkout is unavailable for this session.",
          "Use a checkout ID created in this session.",
        );
  } catch (error) {
    return storageFailure(error);
  }
}

export async function startCheckout(
  db: D1Database,
  session: string | null,
  raw: unknown,
): Promise<z.infer<typeof checkoutStartResultSchema> | CartFailure> {
  if (!session)
    return cartFailure(
      "UNAUTHENTICATED",
      "A session credential is required.",
      "Connect with a provisioned bearer credential.",
    );
  const parsed = checkoutInputSchema.safeParse(raw);
  if (!parsed.success)
    return cartFailure(
      "INVALID_INPUT",
      "Checkout arguments are invalid.",
      "Use the current cart version, one action key, and valid bounded fields.",
      parsed.error.issues.map((i) => i.path.join(".")),
    );
  const input = parsed.data;
  const keyDigest = await digest(input.idempotency_key);
  const fingerprint = await digest(JSON.stringify(input));
  async function replay(): Promise<
    z.infer<typeof checkoutStartResultSchema> | CartFailure | null
  > {
    const row = await db
      .prepare("SELECT * FROM checkouts WHERE session_id=? AND key_digest=?")
      .bind(session, keyDigest)
      .first<CheckoutRow>();
    if (!row) return null;
    return row.fingerprint === fingerprint
      ? { ok: true, replayed: true, checkout: await checkoutResult(db, row) }
      : cartFailure(
          "IDEMPOTENCY_CONFLICT",
          "The action key was used with different arguments.",
          "Use the original arguments to replay, or a new key for a new proposal.",
        );
  }
  try {
    const previous = await replay();
    if (previous) return previous;
    const state = await readCartState(db, session);
    if (!state)
      return cartFailure(
        "UNAUTHENTICATED",
        "The session is unavailable.",
        "Provision a local session.",
      );
    if (state.cart.version !== input.expected_version)
      return cartFailure(
        "VERSION_CONFLICT",
        "The cart version changed.",
        "Read get_cart and prepare a fresh proposal with its current version.",
      );
    if (!state.cart.items.length)
      return cartFailure(
        "EMPTY_CART",
        "The cart is empty.",
        "Add an available variant first.",
      );
    if (state.cart.issues.length)
      return cartFailure(
        "QUANTITY_UNAVAILABLE",
        "The cart contains unavailable items or quantities.",
        "Read get_cart and resolve its item issues.",
      );
    const details = z
      .object({ contact: contactSchema, address: addressSchema })
      .safeParse({
        contact: input.contact ?? {},
        address: input.address ?? {},
      });
    if (!details.success)
      return cartFailure(
        "CHECKOUT_FIELDS_REQUIRED",
        "Checkout details are incomplete.",
        "Ask the user for the listed fields.",
        details.error.issues.map((i) => i.path.join(".")),
      );
    const terms = await catalogTerms(db);
    const id = crypto.randomUUID();
    const snapshot = JSON.stringify({
      id,
      cart_version: state.cart.version,
      state: "AWAITING_USER_CONFIRMATION",
      dataset_version: terms.dataset_version,
      cart: state.cart,
      ...details.data,
      ...(details.data.address.country_code === "SG" &&
      /^\d{6}$/.test(details.data.address.postal_code)
        ? {
            payment_quote: {
              currency: "SGD",
              money_unit: "cents",
              shipping: 0,
              tax: 0,
              payable_total: state.cart.merchandise_subtotal,
              policy: "sg-demo-v1",
              simulated: true,
            },
            review_path: `/checkout/review/${id}`,
          }
        : {}),
    });
    const snapshotDigest = await digest(snapshot);
    const result = await db
      .prepare(`INSERT INTO checkouts(id,session_id,cart_version,snapshot,snapshot_digest,facts,key_digest,fingerprint)
      SELECT ?,?,?,?,?,?,?,? FROM carts WHERE session_id=? AND version=? AND (${cartFactsSql})=?
      AND (SELECT value FROM catalog_metadata WHERE key='dataset_version')=?`)
      .bind(
        id,
        session,
        state.cart.version,
        snapshot,
        snapshotDigest,
        state.facts,
        keyDigest,
        fingerprint,
        session,
        input.expected_version,
        session,
        state.facts,
        terms.dataset_version,
      )
      .run();
    if (!result.meta.changes)
      return cartFailure(
        "VERSION_CONFLICT",
        "Cart or catalogue facts changed before preparation.",
        "Read the cart and prepare a fresh proposal.",
      );
    const found = await getCheckout(db, session, { checkout_id: id });
    return found.ok ? { ...found, replayed: false } : found;
  } catch (error) {
    try {
      const previous = await replay();
      if (previous) return previous;
    } catch {
      return storageFailure(error);
    }
    return storageFailure(error);
  }
}
