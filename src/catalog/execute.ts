import type { Failure } from "./contracts";

export async function execute<
  T extends
    | {
        ok: true;
        terms: { dataset_version: string };
        products?: unknown[];
        results?: unknown[];
      }
    | Failure,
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
            dataset_version: result.terms.dataset_version,
            result_count:
              result.products?.length ?? result.results?.length ?? 1,
          }
        : { error_code: result.error.code }),
    }),
  );
  return result;
}
