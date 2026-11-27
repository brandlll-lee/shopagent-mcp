import { readJsonBody } from "../http/json-body";
import { type Span, traceDatabase } from "../telemetry/trace";
import { type Failure, failure } from "./contracts";
import { execute } from "./execute";
import { getProduct, searchProducts, searchProductsBatch } from "./service";

function respond(result: { ok: boolean; error?: Failure["error"] }) {
  const status = result.ok
    ? 200
    : result.error?.code === "PRODUCT_NOT_FOUND"
      ? 404
      : result.error?.code === "CATALOG_UNAVAILABLE"
        ? 503
        : 400;
  return Response.json(result, { status });
}

export async function catalogRest(
  request: Request,
  db: D1Database,
  requestId: string | Span,
): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === "/agent/v1/products/batch") {
    if (request.method !== "POST")
      return new Response("Method not allowed", {
        status: 405,
        headers: { Allow: "POST" },
      });
    const body = await readJsonBody(request);
    if ("response" in body) return body.response;
    return respond(
      await execute(requestId, "search_products_batch", (span) =>
        searchProductsBatch(traceDatabase(db, span), body.input),
      ),
    );
  }
  if (request.method !== "GET")
    return new Response("Method not allowed", {
      status: 405,
      headers: { Allow: "GET" },
    });
  if (url.pathname === "/agent/v1/products") {
    const input: Record<string, unknown> = {};
    for (const [key, value] of url.searchParams) {
      if (key in input)
        return respond(
          failure(
            "INVALID_INPUT",
            "Repeated query parameters are not supported.",
            "Send one value per parameter.",
          ),
        );
      if (
        [
          "min_price",
          "max_price",
          "max_delivery_days",
          "page",
          "limit",
        ].includes(key)
      )
        input[key] = /^\d+$/.test(value) ? Number(value) : Number.NaN;
      else if (key === "in_stock")
        input[key] =
          value === "true" ? true : value === "false" ? false : value;
      else input[key] = value;
    }
    return respond(
      await execute(requestId, "search_products", (span) =>
        searchProducts(traceDatabase(db, span), input),
      ),
    );
  }
  const match = url.pathname.match(/^\/agent\/v1\/products\/([^/]+)$/);
  if (match) {
    try {
      const input = { product: decodeURIComponent(match[1]) };
      return respond(
        await execute(requestId, "get_product", (span) =>
          getProduct(traceDatabase(db, span), input),
        ),
      );
    } catch {
      return respond(
        failure(
          "INVALID_INPUT",
          "The product identifier is invalid.",
          "Use an identifier returned by search.",
        ),
      );
    }
  }
  return new Response("Not found", { status: 404 });
}
