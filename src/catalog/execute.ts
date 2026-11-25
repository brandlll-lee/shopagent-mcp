export async function execute<
  T extends
    | {
        ok: true;
        terms?: { dataset_version: string };
        products?: unknown[];
        results?: unknown[];
        cart?: { version: number };
        checkout?: { id: string; cart_version: number };
        replayed?: boolean;
        order?: { id: string; state: string; checkout_id: string };
      }
    | { ok: false; error: { code: string } },
>(requestId: string, name: string, operation: () => Promise<T>): Promise<T> {
  const started = performance.now();
  const callId = crypto.randomUUID();
  const result = await operation();
  console.info(
    JSON.stringify({
      event: "operation",
      request_id: requestId,
      call_id: callId,
      tool: name,
      duration_ms: performance.now() - started,
      outcome: result.ok ? "success" : "error",
      ...(result.ok
        ? {
            ...(result.terms
              ? { dataset_version: result.terms.dataset_version }
              : {}),
            ...(result.cart ? { cart_version: result.cart.version } : {}),
            ...(result.checkout
              ? {
                  checkout_id: result.checkout.id,
                  cart_version: result.checkout.cart_version,
                }
              : {}),
            ...(result.replayed !== undefined
              ? { replayed: result.replayed }
              : {}),
            ...(result.order
              ? {
                  order_id: result.order.id,
                  checkout_id: result.order.checkout_id,
                  payment_state: result.order.state,
                }
              : {}),
            result_count:
              result.products?.length ?? result.results?.length ?? 1,
          }
        : { error_code: result.error.code }),
    }),
  );
  return result;
}
