import { z } from "zod";
import { quantitySchema } from "../catalog/contracts";

export const emptySchema = z.strictObject({});
const variantId = z.string().trim().min(1).max(150);
const version = z
  .number()
  .int()
  .min(0)
  .max(Number.MAX_SAFE_INTEGER - 1);
export const removeItemSchema = z.strictObject({
  variant_id: variantId,
  expected_version: version,
});
export const setItemSchema = removeItemSchema.extend({
  quantity: z.number().int().min(1).max(1e9),
});
export const cartFailureSchema = z.object({
  ok: z.literal(false),
  error: z.object({
    code: z.enum([
      "INVALID_INPUT",
      "UNAUTHENTICATED",
      "RESOURCE_NOT_FOUND",
      "EMPTY_CART",
      "QUANTITY_UNAVAILABLE",
      "CHECKOUT_FIELDS_REQUIRED",
      "VERSION_CONFLICT",
      "IDEMPOTENCY_CONFLICT",
      "CART_LIMIT",
      "MONEY_LIMIT",
      "STORAGE_UNAVAILABLE",
    ]),
    message: z.string(),
    guidance: z.string(),
    fields: z.array(z.string()).optional(),
  }),
});
export type CartFailure = z.infer<typeof cartFailureSchema>;
export function cartFailure(
  code: CartFailure["error"]["code"],
  message: string,
  guidance: string,
  fields?: string[],
): CartFailure {
  return {
    ok: false,
    error: { code, message, guidance, ...(fields ? { fields } : {}) },
  };
}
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
export const totalsSchema = {
  currency: z.literal("SGD"),
  money_unit: z.literal("cents"),
  offer_source: z.literal("simulated"),
  merchandise_subtotal: z.number().int().nonnegative().nullable(),
  shipping: z.null(),
  tax: z.null(),
  payable_total: z.null(),
};
export const cartSchema = z.object({
  version: z.number().int().nonnegative(),
  items: z.array(lineSchema),
  issues: z.array(
    z.object({
      variant_id: z.string(),
      code: z.enum(["RESOURCE_NOT_FOUND", "QUANTITY_UNAVAILABLE"]),
    }),
  ),
  ...totalsSchema,
});
export const cartResultSchema = z.object({
  ok: z.literal(true),
  cart: cartSchema,
});
const contactFields = {
  recipient_name: z.string().trim().min(1).max(100),
  email: z.string().trim().max(254).email(),
};
const addressFields = {
  line1: z.string().trim().min(1).max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(1).max(100),
  country_code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/),
  postal_code: z.string().trim().min(1).max(20),
};
export const contactSchema = z.strictObject(contactFields);
export const addressSchema = z.strictObject(addressFields);
export const checkoutInputSchema = z.strictObject({
  expected_version: version,
  idempotency_key: z
    .string()
    .trim()
    .min(8)
    .max(128)
    .describe(
      "One key per checkout-preparation action. Reuse the same key and arguments after a lost response.",
    ),
  contact: contactSchema.partial().optional(),
  address: addressSchema.partial().optional(),
});
export const checkoutReadSchema = z.strictObject({
  checkout_id: z.string().min(1).max(100),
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
  id: z.string(),
  cart_version: z.number().int(),
  state: z.literal("AWAITING_USER_CONFIRMATION"),
  validity: z.enum(["CURRENT", "STALE"]),
  snapshot_digest: z.string(),
  dataset_version: z.string(),
  cart: cartSchema,
  contact: contactSchema,
  address: addressSchema,
  payment_quote: paymentQuoteSchema.optional(),
  review_path: z.string().optional(),
});
export const checkoutReadResultSchema = z.object({
  ok: z.literal(true),
  checkout: checkoutSchema,
});
export const checkoutStartResultSchema = checkoutReadResultSchema.extend({
  replayed: z.boolean(),
});
