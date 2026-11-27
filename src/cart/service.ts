import { z } from "zod";
import { quantitySchema } from "../catalog/contracts";
import {
  type CartFailure,
  type CartOperation,
  cartFailure,
  cartReadSchema,
  cartSchema,
  createCartSchema,
  quoteSchema,
  setItemSchema,
} from "./contracts";

export const cartLinesSql = `SELECT i.variant_id,i.quantity,p.name,v.price,v.stock,v.quantity AS package_quantity,v.delivery_min_days,v.delivery_max_days FROM cart_items i LEFT JOIN variants v ON v.id=i.variant_id LEFT JOIN products p ON p.id=v.product_id WHERE i.cart_id=? ORDER BY i.variant_id`;
export const cartFactsSql = `SELECT json_group_array(json_array(variant_id,quantity,name,price,stock,package_quantity,delivery_min_days,delivery_max_days)) FROM (${cartLinesSql})`;
const headerSchema = z.object({
  id: cartSchema.shape.cart_id,
  version: cartSchema.shape.version,
  state: cartSchema.shape.state,
  checkout_id: cartSchema.shape.checkout_id,
});
const rowSchema = z.object({
  variant_id: z.string(),
  quantity: z.number().int().positive(),
  name: z.string().nullable(),
  price: z.number().int().nonnegative().nullable(),
  stock: z.number().int().nonnegative().nullable(),
  package_quantity: z.string().nullable(),
  delivery_min_days: z.number().int().nullable(),
  delivery_max_days: z.number().int().nullable(),
});
export function storageFailure(error?: unknown): CartFailure {
  return error instanceof Error && error.message === "money_limit"
    ? cartFailure(
        "money_limit",
        "The amount exceeds supported integer arithmetic.",
        "Reduce package quantities.",
      )
    : cartFailure(
        "storage_unavailable",
        "Storage could not complete the operation.",
        "Read current state. Retry uncertain checkout with the same action key and arguments.",
      );
}
export function inputFailure(): CartFailure {
  return cartFailure(
    "invalid_input",
    "Arguments are invalid.",
    "Use the published schema and returned resource IDs.",
  );
}
export function ownerFailure(): CartFailure {
  return cartFailure(
    "unauthenticated",
    "A session credential is required.",
    "Connect with a provisioned bearer credential.",
  );
}
export function missingResource(): CartFailure {
  return cartFailure(
    "resource_not_found",
    "The resource is unavailable.",
    "Use a resource owned by this session.",
  );
}
export async function expireDrafts(db: D1Database, cartId: string) {
  const now = Math.floor(Date.now() / 1000);
  await db.batch([
    db
      .prepare(
        `UPDATE checkouts SET status='EXPIRED' WHERE cart_id=? AND status='ACTIVE' AND expires_at<=? AND NOT EXISTS(SELECT 1 FROM payment_orders p WHERE p.checkout_id=checkouts.id)`,
      )
      .bind(cartId, now),
    db
      .prepare(
        `DELETE FROM buyer_reviews WHERE checkout_id IN (SELECT id FROM checkouts WHERE cart_id=? AND status='EXPIRED')`,
      )
      .bind(cartId),
    db
      .prepare(
        `UPDATE carts SET state='OPEN',checkout_id=NULL WHERE id=? AND state='LOCKED' AND checkout_id IN (SELECT id FROM checkouts WHERE cart_id=? AND status='EXPIRED') AND NOT EXISTS(SELECT 1 FROM payment_orders p WHERE p.cart_id=carts.id)`,
      )
      .bind(cartId, cartId),
  ]);
}
export async function readCartState(
  db: D1Database,
  session: string,
  cartId: string,
) {
  const [header, lines] = await db.batch([
    db
      .prepare(
        "SELECT id,version,state,checkout_id FROM carts WHERE id=? AND session_id=?",
      )
      .bind(cartId, session),
    db.prepare(cartLinesSql).bind(cartId),
  ]);
  if (!header.results[0]) return null;
  const h = headerSchema.parse(header.results[0]);
  const rows = z.array(rowSchema).parse(lines.results);
  const items = rows.map((r) => ({
    variant_id: r.variant_id,
    name: r.name,
    quantity: r.quantity,
    package_quantity: r.package_quantity
      ? quantitySchema.parse(JSON.parse(r.package_quantity))
      : null,
    unit_price: r.price,
    line_total: r.price === null ? null : r.price * r.quantity,
    stock: r.stock,
    delivery:
      r.delivery_min_days === null || r.delivery_max_days === null
        ? null
        : {
            min_working_days: r.delivery_min_days,
            max_working_days: r.delivery_max_days,
          },
  }));
  const issues: z.infer<typeof cartSchema>["issues"] = [];
  for (const r of rows) {
    if (r.price === null || r.name === null)
      issues.push({ variant_id: r.variant_id, code: "resource_not_found" });
    else if (r.quantity > (r.stock ?? 0))
      issues.push({ variant_id: r.variant_id, code: "insufficient_stock" });
  }
  const subtotal = items.some((i) => i.line_total === null)
    ? null
    : items.reduce((n, i) => n + (i.line_total ?? 0), 0);
  if (
    subtotal !== null &&
    (!Number.isSafeInteger(subtotal) ||
      items.some(
        (i) => i.line_total !== null && !Number.isSafeInteger(i.line_total),
      ))
  )
    throw new Error("money_limit");
  const cart = cartSchema.parse({
    cart_id: h.id,
    version: h.version,
    state: h.state,
    checkout_id: h.checkout_id,
    items,
    issues,
    currency: "SGD",
    money_unit: "cents",
    offer_source: "simulated",
    merchandise_subtotal: subtotal,
    shipping: null,
    tax: null,
    payable_total: null,
  });
  return {
    cart,
    facts: JSON.stringify(
      rows.map((r) => [
        r.variant_id,
        r.quantity,
        r.name,
        r.price,
        r.stock,
        r.package_quantity,
        r.delivery_min_days,
        r.delivery_max_days,
      ]),
    ),
  };
}
export async function createCart({ db, session, raw }: CartOperation) {
  if (!session) return ownerFailure();
  const parsed = createCartSchema.safeParse(raw);
  if (!parsed.success) return inputFailure();
  const sums = new Map<string, number>();
  for (const i of parsed.data.items ?? [])
    sums.set(i.variant_id, (sums.get(i.variant_id) ?? 0) + i.quantity);
  if ([...sums.values()].some((q) => q > 99))
    return cartFailure(
      "cart_limit",
      "At most 99 packages of one variant are supported.",
      "Reduce the package quantity.",
    );
  const cartId = crypto.randomUUID();
  try {
    const statements: D1PreparedStatement[] = [];
    for (const [id, quantity] of sums) {
      const v = await db
        .prepare("SELECT price,stock FROM variants WHERE id=?")
        .bind(id)
        .first();
      if (!v) return missingResource();
      const value = z
        .object({
          price: z.number().int().nonnegative(),
          stock: z.number().int().nonnegative(),
        })
        .parse(v);
      if (quantity > value.stock)
        return cartFailure(
          "insufficient_stock",
          "The requested quantity exceeds stock.",
          "Choose fewer packages.",
        );
      statements.push(
        db
          .prepare(
            "INSERT INTO cart_items(cart_id,variant_id,quantity) VALUES (?,?,?)",
          )
          .bind(cartId, id, quantity),
      );
    }
    // Every variant is rechecked in the atomic insert; a failed guard aborts dependent item inserts.
    const ids = [...sums.keys()];
    const guard = ids
      .map(() => "EXISTS(SELECT 1 FROM variants WHERE id=? AND stock>=?)")
      .join(" AND ");
    const values = [...sums].flatMap(([id, q]) => [id, q]);
    await db.batch([
      db
        .prepare(
          `INSERT INTO carts(id,session_id) SELECT ?,? WHERE EXISTS(SELECT 1 FROM sessions WHERE id=?)${guard ? ` AND ${guard}` : ""}`,
        )
        .bind(cartId, session, session, ...values),
      ...statements,
    ]);
    const state = await readCartState(db, session, cartId);
    return state ? { ok: true as const, cart: state.cart } : ownerFailure();
  } catch (e) {
    return storageFailure(e);
  }
}
export async function getCart({ db, session, raw }: CartOperation) {
  if (!session) return ownerFailure();
  const p = cartReadSchema.safeParse(raw);
  if (!p.success) return inputFailure();
  try {
    const owned = await readCartState(db, session, p.data.cart_id);
    if (!owned) return missingResource();
    await expireDrafts(db, p.data.cart_id);
    const state = await readCartState(db, session, p.data.cart_id);
    return state ? { ok: true as const, cart: state.cart } : missingResource();
  } catch (e) {
    return storageFailure(e);
  }
}
export function makeQuote(cart: z.infer<typeof cartSchema>) {
  if (!cart.items.length)
    return cartFailure(
      "empty_cart",
      "The cart is empty.",
      "Add an available product.",
    );
  if (cart.issues.length || cart.merchandise_subtotal === null)
    return cartFailure(
      "insufficient_stock",
      "Cart items are unavailable.",
      "Check current items and quantities.",
    );
  return {
    ok: true as const,
    quote: quoteSchema.parse({
      cart_id: cart.cart_id,
      version: cart.version,
      items: cart.items,
      currency: "SGD",
      money_unit: "cents",
      merchandise_subtotal: cart.merchandise_subtotal,
      shipping: 0,
      tax: 0,
      total: cart.merchandise_subtotal,
      simulated: true,
      stock_reserved: false,
    }),
  };
}
export async function quoteCart(args: CartOperation) {
  const result = await getCart(args);
  return result.ok ? makeQuote(result.cart) : result;
}
export async function setCartItem({ db, session, raw }: CartOperation) {
  if (!session) return ownerFailure();
  const p = setItemSchema.safeParse(raw);
  if (!p.success) return inputFailure();
  const i = p.data;
  try {
    let state = await readCartState(db, session, i.cart_id);
    if (!state) return missingResource();
    await expireDrafts(db, i.cart_id);
    state = await readCartState(db, session, i.cart_id);
    if (!state) return missingResource();
    const c = state.cart;
    if (c.state === "CLOSED")
      return cartFailure(
        "cart_closed",
        "This purchase is closed.",
        "Create a new cart.",
      );
    if (c.version !== i.version)
      return cartFailure(
        "cart_changed",
        "The cart changed.",
        "Read current items before retrying.",
        { current_cart: c },
      );
    if (
      c.checkout_id &&
      (await db
        .prepare("SELECT id FROM payment_orders WHERE checkout_id=?")
        .bind(c.checkout_id)
        .first())
    )
      return cartFailure(
        "cart_locked",
        "Payment has started.",
        "Read the existing order.",
      );
    const old = c.items.find((v) => v.variant_id === i.variant_id);
    if ((old?.quantity ?? 0) === i.quantity)
      return { ok: true as const, cart: c };
    if (!old && i.quantity > 0 && c.items.length >= 20)
      return cartFailure(
        "cart_limit",
        "At most twenty variants are supported.",
        "Remove a line first.",
      );
    if (i.quantity > 0) {
      const v = await db
        .prepare("SELECT price,stock FROM variants WHERE id=?")
        .bind(i.variant_id)
        .first();
      if (!v) return missingResource();
      const value = rowSchema.pick({ price: true, stock: true }).parse(v);
      if (i.quantity > (value.stock ?? 0))
        return cartFailure(
          "insufficient_stock",
          "Requested packages exceed stock.",
          "Choose fewer packages.",
        );
      if (
        !Number.isSafeInteger(
          (c.merchandise_subtotal ?? 0) -
            (old?.line_total ?? 0) +
            (value.price ?? 0) * i.quantity,
        )
      )
        throw new Error("money_limit");
    }
    const marker = crypto.randomUUID();
    const guard = "SELECT 1 FROM carts WHERE id=? AND last_mutation=?";
    const results = await db.batch([
      db
        .prepare(
          `UPDATE carts SET version=version+1,last_mutation=?,state='OPEN' WHERE id=? AND session_id=? AND version=? AND state!='CLOSED' AND (${cartFactsSql})=? AND NOT EXISTS(SELECT 1 FROM payment_orders p WHERE p.cart_id=carts.id) AND (?=0 OR EXISTS(SELECT 1 FROM variants WHERE id=? AND stock>=?))`,
        )
        .bind(
          marker,
          i.cart_id,
          session,
          i.version,
          i.cart_id,
          state.facts,
          i.quantity,
          i.variant_id,
          i.quantity,
        ),
      db
        .prepare(
          `DELETE FROM buyer_reviews WHERE checkout_id IN(SELECT id FROM checkouts WHERE cart_id=? AND status='ACTIVE') AND EXISTS(${guard})`,
        )
        .bind(i.cart_id, i.cart_id, marker),
      db
        .prepare(
          `UPDATE checkouts SET status='SUPERSEDED' WHERE cart_id=? AND status='ACTIVE' AND EXISTS(${guard})`,
        )
        .bind(i.cart_id, i.cart_id, marker),
      db
        .prepare(
          `UPDATE carts SET checkout_id=NULL WHERE id=? AND last_mutation=?`,
        )
        .bind(i.cart_id, marker),
      i.quantity === 0
        ? db
            .prepare(
              `DELETE FROM cart_items WHERE cart_id=? AND variant_id=? AND EXISTS(${guard})`,
            )
            .bind(i.cart_id, i.variant_id, i.cart_id, marker)
        : db
            .prepare(
              `INSERT INTO cart_items(cart_id,variant_id,quantity) SELECT ?,?,? WHERE EXISTS(${guard}) ON CONFLICT(cart_id,variant_id) DO UPDATE SET quantity=excluded.quantity`,
            )
            .bind(i.cart_id, i.variant_id, i.quantity, i.cart_id, marker),
    ]);
    if (!results[0].meta.changes) {
      const latest = await getCart({
        db,
        session,
        raw: { cart_id: i.cart_id },
      });
      return cartFailure(
        "cart_changed",
        "The cart changed before writing.",
        "Read the latest state.",
        latest.ok ? { current_cart: latest.cart } : {},
      );
    }
    return getCart({ db, session, raw: { cart_id: i.cart_id } });
  } catch (e) {
    return storageFailure(e);
  }
}
