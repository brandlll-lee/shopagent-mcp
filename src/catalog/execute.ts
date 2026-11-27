import { z } from "zod";
import { Span } from "../telemetry/trace";

const resultSchema = z.object({
  ok: z.boolean(),
  error: z.object({ code: z.string() }).optional(),
  terms: z.object({ dataset_version: z.string() }).optional(),
  cart: z.object({ cart_id: z.string(), version: z.number() }).optional(),
  checkout: z
    .object({ checkout_id: z.string(), cart_version: z.number() })
    .optional(),
  replayed: z.boolean().optional(),
  order: z
    .object({ id: z.string(), state: z.string(), checkout_id: z.string() })
    .optional(),
  products: z.array(z.unknown()).optional(),
  results: z.array(z.unknown()).optional(),
});
export async function execute<T extends { ok: boolean }>(
  context: string | Span,
  name: string,
  operation: (span?: Span) => Promise<T>,
): Promise<T> {
  const span =
    context instanceof Span ? context.child(name, "business") : undefined;
  const started = performance.now();
  try {
    const result = await operation(span),
      parsed = resultSchema.parse(result);
    const attributes = {
      tool: name,
      ...(parsed.cart
        ? { cart_id: parsed.cart.cart_id, cart_version: parsed.cart.version }
        : {}),
      ...(parsed.checkout
        ? {
            checkout_id: parsed.checkout.checkout_id,
            cart_version: parsed.checkout.cart_version,
          }
        : {}),
      ...(parsed.order
        ? {
            order_id: parsed.order.id,
            checkout_id: parsed.order.checkout_id,
            payment_state: parsed.order.state,
          }
        : {}),
      ...(parsed.replayed !== undefined ? { replayed: parsed.replayed } : {}),
      ...(parsed.terms
        ? { dataset_version: parsed.terms.dataset_version }
        : {}),
      result_count: parsed.products?.length ?? parsed.results?.length ?? 1,
    };
    span?.finish(
      parsed.ok ? "success" : "error",
      attributes,
      parsed.error?.code,
    );
    try {
      console.info(
        JSON.stringify({
          event: "operation",
          request_id: context instanceof Span ? context.request_id : context,
          call_id: span?.span_id ?? crypto.randomUUID(),
          duration_ms: performance.now() - started,
          outcome: parsed.ok ? "success" : "error",
          ...attributes,
          ...(parsed.error ? { error_code: parsed.error.code } : {}),
        }),
      );
    } catch {
      // Logging cannot change a committed result.
    }
    return result;
  } catch (error) {
    span?.finish("error", { tool: name }, "operation_exception");
    throw error;
  }
}
