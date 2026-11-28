import { z } from "zod";
import { quantitySchema } from "../catalog/contracts";

export const cartIdSchema = z.uuid().brand<"CartId">();
export const checkoutIdSchema = z.uuid().brand<"CheckoutId">();
export const versionSchema = z
  .number()
  .int()
  .min(1)
  .max(Number.MAX_SAFE_INTEGER - 1);
export const detailsVersionSchema = z
  .number()
  .int()
  .min(0)
  .max(Number.MAX_SAFE_INTEGER - 1);
export const keySchema = z
  .string()
  .min(1)
  .max(128)
  .refine((v) => v.trim().length > 0, "Use a nonblank action key.");
export const variantIdSchema = z.string().trim().min(1).max(150);
const itemInput = z.strictObject({
  variant_id: variantIdSchema,
  quantity: z.number().int().min(1).max(99),
});
export const createCartSchema = z.strictObject({
  items: z.array(itemInput).min(1).max(20).optional(),
});
export const cartReadSchema = z.strictObject({ cart_id: cartIdSchema });
export const setItemSchema = cartReadSchema.extend({
  version: versionSchema,
  variant_id: variantIdSchema,
  quantity: z.number().int().min(0).max(99),
});
export const lineSchema = z.object({
  variant_id: z.string(),
  name: z.string().nullable(),
  quantity: z.number().int().positive(),
  package_quantity: quantitySchema.nullable(),
  unit_price: z.number().int().nonnegative().nullable(),
  line_total: z.number().int().nonnegative().nullable(),
  stock: z.number().int().nonnegative().nullable(),
  delivery: z
    .object({
      min_working_days: z.number().int(),
      max_working_days: z.number().int(),
    })
    .nullable(),
});
export const cartSchema = z.object({
  cart_id: cartIdSchema,
  version: versionSchema,
  state: z.enum(["OPEN", "LOCKED", "CLOSED"]),
  checkout_id: checkoutIdSchema.nullable(),
  items: z.array(lineSchema),
  issues: z.array(
    z.object({
      variant_id: z.string(),
      code: z.enum(["resource_not_found", "insufficient_stock"]),
    }),
  ),
  currency: z.literal("SGD"),
  money_unit: z.literal("cents"),
  offer_source: z.literal("simulated"),
  merchandise_subtotal: z.number().int().nonnegative().nullable(),
  shipping: z.null(),
  tax: z.null(),
  payable_total: z.null(),
});
export const quoteSchema = z.object({
  cart_id: cartIdSchema,
  version: versionSchema,
  items: z.array(lineSchema),
  currency: z.literal("SGD"),
  money_unit: z.literal("cents"),
  merchandise_subtotal: z.number().int().nonnegative(),
  shipping: z.literal(0),
  tax: z.literal(0),
  total: z.number().int().nonnegative(),
  simulated: z.literal(true),
  stock_reserved: z.literal(false),
});
export const cartFailureSchema = z.object({
  ok: z.literal(false),
  error: z.object({
    code: z.enum([
      "invalid_input",
      "unauthenticated",
      "resource_not_found",
      "empty_cart",
      "cart_changed",
      "cart_locked",
      "cart_closed",
      "insufficient_stock",
      "total_changed",
      "idempotency_conflict",
      "details_changed",
      "checkout_locked",
      "checkout_expired",
      "checkout_superseded",
      "invalid_delivery_details",
      "cart_limit",
      "money_limit",
      "storage_unavailable",
    ]),
    message: z.string(),
    guidance: z.string(),
    fields: z.array(z.string()).optional(),
    current_cart: cartSchema.optional(),
    details_version: detailsVersionSchema.optional(),
  }),
});
export type CartFailure = z.infer<typeof cartFailureSchema>;
export function cartFailure(
  code: CartFailure["error"]["code"],
  message: string,
  guidance: string,
  extra: Omit<CartFailure["error"], "code" | "message" | "guidance"> = {},
): CartFailure {
  return { ok: false, error: { code, message, guidance, ...extra } };
}
export const cartResultSchema = z.object({
  ok: z.literal(true),
  cart: cartSchema,
});
export const quoteResultSchema = z.object({
  ok: z.literal(true),
  quote: quoteSchema,
});
export const detailsInputSchema = z.strictObject({
  contact: z.strictObject({
    name: z.string().trim().min(1).max(100),
    email: z.string().trim().max(254).email(),
    phone: z.string().trim().min(1).max(32),
  }),
  delivery: z
    .strictObject({
      address_line1: z.string().trim().min(1).max(200),
      postal_code: z.string().regex(/^\d{6}$/),
      unit_number: z.string().trim().min(1).max(30).optional(),
      no_unit_number: z.boolean().default(false),
      recipient_name: z.string().trim().min(1).max(100).optional(),
      recipient_phone: z.string().trim().min(1).max(32).optional(),
      address_line2: z.string().trim().max(200).optional(),
      city: z.string().trim().min(1).max(100).default("Singapore"),
      country: z.literal("SG").default("SG"),
    })
    .refine(
      (d) => (d.no_unit_number ? !d.unit_number : !!d.unit_number),
      "Supply a unit number or explicitly confirm no unit number.",
    ),
});
export function normalizeDetails(d: z.infer<typeof detailsInputSchema>) {
  return {
    contact: d.contact,
    delivery: {
      ...d.delivery,
      recipient_name: d.delivery.recipient_name ?? d.contact.name,
      recipient_phone: d.delivery.recipient_phone ?? d.contact.phone,
    },
  };
}
export const checkoutInputSchema = cartReadSchema.extend({
  version: versionSchema,
  expected_total: z.number().int().min(0).max(99_999_999),
  idempotency_key: keySchema,
  details: detailsInputSchema.optional(),
});
export const checkoutReadSchema = z.strictObject({
  checkout_id: checkoutIdSchema,
});
export const detailsUpdateSchema = checkoutReadSchema.extend({
  details_version: detailsVersionSchema,
  details: detailsInputSchema,
});
export const paymentQuoteSchema = z.object({
  currency: z.literal("SGD"),
  money_unit: z.literal("cents"),
  shipping: z.literal(0),
  tax: z.literal(0),
  payable_total: z.number().int().nonnegative(),
  policy: z.literal("sg-demo-v1"),
  simulated: z.literal(true),
});
export const checkoutSchema = z.object({
  checkout_id: checkoutIdSchema,
  cart_id: cartIdSchema,
  cart_version: z.number().int().nonnegative(),
  status: z.enum(["ACTIVE", "SUPERSEDED", "EXPIRED", "PAYMENT_FROZEN"]),
  details_version: detailsVersionSchema,
  details: detailsInputSchema.nullable(),
  validity: z.enum(["CURRENT", "STALE"]),
  snapshot_digest: z.string(),
  dataset_version: z.string(),
  cart: cartSchema,
  quote: quoteSchema,
  payment_quote: paymentQuoteSchema,
  expires_at: z.number().int(),
  next_action: z.enum([
    "NEEDS_DETAILS",
    "NEEDS_BUYER_APPROVAL",
    "READY_FOR_PAYMENT",
    "PAYMENT_FROZEN",
    "REBUILD_CHECKOUT",
  ]),
});
export const checkoutReadResultSchema = z.object({
  ok: z.literal(true),
  checkout: checkoutSchema,
});
const recordedQuantitySchema = z.union([
  quantitySchema,
  z
    .object({
      per_unit: z.number().positive(),
      pack_count: z.number().int().positive(),
      total: z.number().positive(),
      basis: z.enum(["ml", "g", "piece"]),
    })
    .transform((quantity) =>
      quantity.basis === "piece"
        ? null
        : {
            size: { value: quantity.per_unit, unit: quantity.basis },
            pack_quantity: quantity.pack_count,
            total_quantity: quantity.total,
          },
    ),
]);
const recordedLineSchema = lineSchema.extend({
  package_quantity: recordedQuantitySchema.nullable(),
});
export const recordedCheckoutSchema = checkoutSchema.extend({
  cart: cartSchema.extend({ items: z.array(recordedLineSchema) }),
  quote: quoteSchema.extend({ items: z.array(recordedLineSchema) }),
});
export const recordedCartItemsSchema = z.array(recordedLineSchema);
export const checkoutStartResultSchema = checkoutReadResultSchema.extend({
  replayed: z.boolean(),
});
export type CartOperation = {
  db: D1Database;
  session: string | null;
  raw: unknown;
};
export const checkoutRowSchema = z.object({
  id: checkoutIdSchema,
  session_id: z.string(),
  cart_id: cartIdSchema,
  cart_version: z.number().int(),
  snapshot: z.string(),
  snapshot_digest: z.string(),
  facts: z.string(),
  key_digest: z.string(),
  fingerprint: z.string(),
  status: checkoutSchema.shape.status,
  details_version: detailsVersionSchema,
  expires_at: z.number().int(),
  schema_version: z.number().int(),
  origin_trace_id: z.string().nullable(),
  origin_span_id: z.string().nullable(),
});
export type CheckoutRow = z.infer<typeof checkoutRowSchema>;
