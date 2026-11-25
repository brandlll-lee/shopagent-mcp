import type { z } from "zod";
import type { Quantity } from "../catalog/normalize";
import {
  cartFailure,
  type CartFailure,
  type cartResultSchema,
  type cartSchema,
  emptySchema,
  setItemSchema,
  removeItemSchema,
} from "./contracts";

export const cartLinesSql = `SELECT i.variant_id, i.quantity, p.name, v.price, v.stock,
  v.quantity AS package_quantity, v.delivery_min_days, v.delivery_max_days
  FROM cart_items i LEFT JOIN variants v ON v.id=i.variant_id
  LEFT JOIN products p ON p.id=v.product_id WHERE i.session_id=? ORDER BY i.variant_id`;
type CartRow = {
  variant_id: string;
  quantity: number;
  name: string | null;
  price: number | null;
  stock: number | null;
  package_quantity: string | null;
  delivery_min_days: number | null;
  delivery_max_days: number | null;
};
export const cartFactsSql = `SELECT json_group_array(json_array(variant_id,quantity,name,price,stock,package_quantity,delivery_min_days,delivery_max_days)) FROM (${cartLinesSql})`;

export async function readCartState(db: D1Database, session: string) {
  const [header, lines] = await db.batch([
    db.prepare("SELECT version FROM carts WHERE session_id=?").bind(session),
    db.prepare(cartLinesSql).bind(session),
  ]);
  const head = header.results[0] as { version: number } | undefined;
  if (!head) return null;
  const rows = lines.results as CartRow[];
  const items = rows.map((row) => ({
    variant_id: row.variant_id,
    name: row.name,
    quantity: row.quantity,
    package_quantity: row.package_quantity
      ? (JSON.parse(row.package_quantity) as Quantity)
      : null,
    unit_price: row.price,
    line_total: row.price === null ? null : row.price * row.quantity,
    stock: row.stock,
    delivery:
      row.delivery_min_days === null || row.delivery_max_days === null
        ? null
        : {
            min_working_days: row.delivery_min_days,
            max_working_days: row.delivery_max_days,
          },
  }));
  const issues = rows.flatMap<z.infer<typeof cartSchema>["issues"][number]>(
    (r) =>
      r.price === null || r.name === null
        ? [{ variant_id: r.variant_id, code: "RESOURCE_NOT_FOUND" as const }]
        : r.quantity > (r.stock ?? 0)
          ? [
              {
                variant_id: r.variant_id,
                code: "QUANTITY_UNAVAILABLE" as const,
              },
            ]
          : [],
  );
  const subtotal = items.some((i) => i.line_total === null)
    ? null
    : items.reduce((sum, i) => sum + (i.line_total ?? 0), 0);
  if (
    (subtotal !== null && !Number.isSafeInteger(subtotal)) ||
    items.some(
      (i) => i.line_total !== null && !Number.isSafeInteger(i.line_total),
    )
  )
    throw new Error("MONEY_LIMIT");
  const cart: z.infer<typeof cartSchema> = {
    version: head.version,
    items,
    issues,
    currency: "SGD" as const,
    money_unit: "cents" as const,
    offer_source: "simulated" as const,
    merchandise_subtotal: subtotal,
    shipping: null,
    tax: null,
    payable_total: null,
  };
  const facts = JSON.stringify(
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
  );
  return { cart, facts };
}

export async function readCart(db: D1Database, session: string) {
  return (await readCartState(db, session))?.cart ?? null;
}

export function storageFailure(error: unknown): CartFailure {
  return error instanceof Error && error.message === "MONEY_LIMIT"
    ? cartFailure(
        "MONEY_LIMIT",
        "The amount exceeds supported integer arithmetic.",
        "Reduce package quantities.",
      )
    : cartFailure(
        "STORAGE_UNAVAILABLE",
        "Cart storage could not complete the operation.",
        "Read the current state. Retry checkout preparation with the same action key after uncertain completion.",
      );
}

export async function getCart(
  db: D1Database,
  session: string | null,
  raw: unknown,
): Promise<z.infer<typeof cartResultSchema> | CartFailure> {
  if (!session)
    return cartFailure(
      "UNAUTHENTICATED",
      "A local session credential is required.",
      "Connect with the provisioned bearer credential.",
    );
  if (!emptySchema.safeParse(raw).success)
    return cartFailure(
      "INVALID_INPUT",
      "Cart read takes no arguments.",
      "Use the authenticated session context.",
    );
  try {
    const cart = await readCart(db, session);
    return cart
      ? { ok: true, cart }
      : cartFailure(
          "UNAUTHENTICATED",
          "The session is unavailable.",
          "Provision a local session credential.",
        );
  } catch (error) {
    return storageFailure(error);
  }
}

export async function setCartItem(
  db: D1Database,
  session: string | null,
  raw: unknown,
) {
  return mutateCart(db, session, raw, "set");
}

export async function removeCartItem(
  db: D1Database,
  session: string | null,
  raw: unknown,
) {
  return mutateCart(db, session, raw, "remove");
}

async function mutateCart(
  db: D1Database,
  session: string | null,
  raw: unknown,
  action: "set" | "remove",
): Promise<z.infer<typeof cartResultSchema> | CartFailure> {
  if (!session)
    return cartFailure(
      "UNAUTHENTICATED",
      "A session credential is required.",
      "Connect with a provisioned bearer credential.",
    );
  const parsed = (
    action === "set" ? setItemSchema : removeItemSchema
  ).safeParse(raw);
  if (!parsed.success)
    return cartFailure(
      "INVALID_INPUT",
      "Cart arguments are invalid.",
      "Use a returned variant ID, an integer package quantity, and the current cart version.",
    );
  const { variant_id, expected_version } = parsed.data;
  const quantity =
    "quantity" in parsed.data && typeof parsed.data.quantity === "number"
      ? parsed.data.quantity
      : null;
  try {
    const state = await readCartState(db, session);
    if (!state)
      return cartFailure(
        "UNAUTHENTICATED",
        "The session is unavailable.",
        "Provision a local session.",
      );
    const current = state.cart;
    if (current.version !== expected_version)
      return cartFailure(
        "VERSION_CONFLICT",
        "The cart version changed.",
        "Read get_cart and use its current version.",
      );
    const old = current.items.find((i) => i.variant_id === variant_id);
    let checkedPrice: number | null = null;
    if (quantity !== null) {
      const variant = await db
        .prepare("SELECT price,stock FROM variants WHERE id=?")
        .bind(variant_id)
        .first<{ price: number; stock: number }>();
      if (!variant)
        return cartFailure(
          "RESOURCE_NOT_FOUND",
          "The variant does not exist.",
          "Search for an available variant.",
        );
      checkedPrice = variant.price;
      if (quantity > variant.stock)
        return cartFailure(
          "QUANTITY_UNAVAILABLE",
          "Requested packages exceed stock.",
          "Read current stock and choose a supported quantity.",
        );
      if (!old && current.items.length >= 50)
        return cartFailure(
          "CART_LIMIT",
          "The cart contains fifty distinct variants.",
          "Remove a cart item before adding another variant.",
        );
      const subtotal =
        (current.merchandise_subtotal ?? 0) -
        (old?.line_total ?? 0) +
        variant.price * quantity;
      if (
        !Number.isSafeInteger(subtotal) ||
        !Number.isSafeInteger(variant.price * quantity)
      )
        throw new Error("MONEY_LIMIT");
    }
    if ((quantity === null && !old) || quantity === old?.quantity)
      return { ok: true, cart: current };
    const mutation = crypto.randomUUID();
    const guard = "SELECT 1 FROM carts WHERE session_id=? AND last_mutation=?";
    const result = await db.batch([
      db
        .prepare(`UPDATE carts SET version=version+1,last_mutation=? WHERE session_id=? AND version=?
        AND (${cartFactsSql})=?
        AND (? IS NULL OR EXISTS(SELECT 1 FROM variants WHERE id=? AND stock>=? AND price=?))`)
        .bind(
          mutation,
          session,
          expected_version,
          session,
          state.facts,
          quantity,
          variant_id,
          quantity,
          checkedPrice,
        ),
      quantity === null
        ? db
            .prepare(
              `DELETE FROM cart_items WHERE session_id=? AND variant_id=? AND EXISTS(${guard})`,
            )
            .bind(session, variant_id, session, mutation)
        : db
            .prepare(`INSERT INTO cart_items(session_id,variant_id,quantity) SELECT ?,?,? WHERE EXISTS(${guard})
          ON CONFLICT(session_id,variant_id) DO UPDATE SET quantity=excluded.quantity`)
            .bind(session, variant_id, quantity, session, mutation),
    ]);
    if (!result[0].meta.changes)
      return cartFailure(
        "VERSION_CONFLICT",
        "Cart state changed before the write.",
        "Read get_cart and check current stock and version.",
      );
    return {
      ok: true,
      cart: (await readCart(db, session)) as NonNullable<typeof current>,
    };
  } catch (error) {
    return storageFailure(error);
  }
}
