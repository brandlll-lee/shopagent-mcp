import { z } from "zod";
import {
  cartIdSchema,
  checkoutIdSchema,
  detailsVersionSchema,
  keySchema,
} from "../cart/contracts";

export interface PaymentConfig {
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  APP_URL?: string;
}
export const paymentInputSchema = z.strictObject({
  checkout_id: checkoutIdSchema,
  details_version: detailsVersionSchema,
  expected_total: z.number().int().min(50).max(99_999_999),
  idempotency_key: keySchema,
});
export const orderIdSchema = z.uuid().brand<"OrderId">();
export const orderInputSchema = z.strictObject({ order_id: orderIdSchema });
export const orderSchema = z.object({
  id: orderIdSchema,
  order_id: orderIdSchema,
  cart_id: cartIdSchema,
  details_version: detailsVersionSchema,
  checkout_id: checkoutIdSchema,
  snapshot_digest: z.string(),
  state: z.enum([
    "PREPARING_PAYMENT",
    "PAYMENT_UNCERTAIN",
    "PENDING_PAYMENT",
    "PAID",
    "EXPIRED",
  ]),
  currency: z.literal("SGD"),
  money_unit: z.literal("cents"),
  merchandise_subtotal: z.number().int(),
  shipping: z.literal(0),
  tax: z.literal(0),
  payable_total: z.number().int(),
  simulated: z.literal(true),
  payment_mode: z.literal("test"),
  stock_reserved: z.literal(false),
  items: z.array(
    z.object({
      variant_id: z.string(),
      name: z.string(),
      quantity: z.number().int(),
      unit_price: z.number().int(),
      line_total: z.number().int(),
    }),
  ),
  payment_url: z.string().nullable(),
  expires_at: z.number().int().nullable(),
  paid_at: z.number().int().nullable(),
});
export const orderResultSchema = z.object({
  ok: z.literal(true),
  order: orderSchema,
});
export const paymentResultSchema = orderResultSchema.extend({
  replayed: z.boolean(),
});
export const reviewTokenSchema = z.strictObject({
  token: z.string().regex(/^[a-f0-9]{64}$/),
});
export const confirmationSchema = reviewTokenSchema.extend({
  snapshot_digest: z.string().regex(/^[a-f0-9]{64}$/),
  expected_total: z.number().int().min(50).max(99_999_999),
});
export const paymentFailureSchema = z.object({
  ok: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string(),
    guidance: z.string(),
  }),
});
export type PaymentFailure = z.infer<typeof paymentFailureSchema>;
export function paymentFailure(
  code: string,
  message: string,
  guidance: string,
): PaymentFailure {
  return { ok: false, error: { code, message, guidance } };
}
export function paymentStorageFailure(): PaymentFailure {
  return paymentFailure(
    "STORAGE_UNAVAILABLE",
    "Payment storage is unavailable.",
    "Retry with the same action key and arguments after uncertain completion.",
  );
}
