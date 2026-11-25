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
  requestId: string,
): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === "/agent/v1/products/batch") {
    if (request.method !== "POST")
      return new Response("Method not allowed", {
        status: 405,
        headers: { Allow: "POST" },
      });
    if (
      request.headers
        .get("content-type")
        ?.split(";")[0]
        .trim()
        .toLowerCase() !== "application/json"
    )
      return respond(
        failure(
          "INVALID_INPUT",
          "A JSON body is required.",
          "Send Content-Type: application/json.",
        ),
      );
    try {
      const reader = request.body?.getReader();
      const parts: Uint8Array[] = [];
      let size = 0;
      if (reader)
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > 32768) {
            await reader.cancel();
            return new Response("Request body too large", { status: 413 });
          }
          parts.push(value);
        }
      const input = JSON.parse(await new Blob(parts).text());
      return respond(
        await execute(requestId, "search_products_batch", () =>
          searchProductsBatch(db, input),
        ),
      );
    } catch {
      return respond(
        failure(
          "INVALID_INPUT",
          "The JSON body is invalid.",
          "Send a JSON object with a queries array.",
        ),
      );
    }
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
      await execute(requestId, "search_products", () =>
        searchProducts(db, input),
      ),
    );
  }
  const match = url.pathname.match(/^\/agent\/v1\/products\/([^/]+)$/);
  if (match) {
    try {
      const input = { product: decodeURIComponent(match[1]) };
      return respond(
        await execute(requestId, "get_product", () => getProduct(db, input)),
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
