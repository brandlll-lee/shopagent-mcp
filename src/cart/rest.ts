import { execute } from "../catalog/execute";
import { readJsonBody } from "../http/json-body";
import { type Span, traceDatabase } from "../telemetry/trace";
import { createCheckout, getCheckout, setCheckoutDetails } from "./checkout";
import { cartFailure } from "./contracts";
import { createCart, getCart, quoteCart, setCartItem } from "./service";

export function cartResponse(result: {
  ok: boolean;
  error?: { code: string };
}) {
  const code = result.error?.code ?? "";
  const status = result.ok
    ? 200
    : code === "unauthenticated"
      ? 401
      : code === "resource_not_found"
        ? 404
        : code === "storage_unavailable"
          ? 503
          : [
                "cart_changed",
                "cart_locked",
                "cart_closed",
                "total_changed",
                "idempotency_conflict",
                "details_changed",
                "checkout_locked",
                "checkout_expired",
                "checkout_superseded",
              ].includes(code)
            ? 409
            : 422;
  return Response.json(result, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
export async function cartRest(
  request: Request,
  db: D1Database,
  requestId: string | Span,
  session: string | null,
): Promise<Response> {
  if (!session)
    return cartResponse(
      cartFailure(
        "unauthenticated",
        "A session credential is required.",
        "Connect with your credential.",
      ),
    );
  const url = new URL(request.url);
  if (url.search)
    return cartResponse(
      cartFailure(
        "invalid_input",
        "Query parameters are not supported.",
        "Use the documented path and body.",
      ),
    );
  const match = url.pathname.match(
    /^\/agent\/v1\/(carts|checkouts)(?:\/([^/]+))?(?:\/(quote|checkout|items|details))?(?:\/([^/]+))?$/,
  );
  if (!match) return new Response("Not found", { status: 404 });
  const [, collection, id, action, variant] = match;
  const name =
    collection === "carts"
      ? !id
        ? "create_cart"
        : action === "items" && variant
          ? "set_cart_item"
          : action === "quote"
            ? "quote_cart"
            : action === "checkout"
              ? "create_checkout"
              : !action
                ? "get_cart"
                : null
      : id
        ? action === "details"
          ? "set_checkout_details"
          : !action
            ? "get_checkout"
            : null
        : null;
  if (!name) return new Response("Not found", { status: 404 });
  const method = ["get_cart", "quote_cart", "get_checkout"].includes(name)
    ? "GET"
    : ["set_cart_item", "set_checkout_details"].includes(name)
      ? "PUT"
      : "POST";
  if (request.method !== method)
    return new Response("Method not allowed", {
      status: 405,
      headers: { Allow: method },
    });
  let body: unknown = {};
  if (method !== "GET") {
    const parsed = await readJsonBody(request);
    if ("response" in parsed) return parsed.response;
    body = parsed.input;
  }
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    "cart_id" in body ||
    "checkout_id" in body ||
    "variant_id" in body
  )
    return cartResponse(
      cartFailure(
        "invalid_input",
        "Path identifiers cannot appear in the body.",
        "Use the documented JSON fields.",
      ),
    );
  try {
    const raw = {
      ...body,
      ...(id
        ? {
            [collection === "carts" ? "cart_id" : "checkout_id"]:
              decodeURIComponent(id),
          }
        : {}),
      ...(variant ? { variant_id: decodeURIComponent(variant) } : {}),
    };
    const args = { db, session, raw };
    switch (name) {
      case "create_cart":
        return cartResponse(
          await execute(requestId, name, (span) =>
            createCart({ ...args, db: traceDatabase(db, span) }),
          ),
        );
      case "get_cart":
        return cartResponse(
          await execute(requestId, name, (span) =>
            getCart({ ...args, db: traceDatabase(db, span) }),
          ),
        );
      case "quote_cart":
        return cartResponse(
          await execute(requestId, name, (span) =>
            quoteCart({ ...args, db: traceDatabase(db, span) }),
          ),
        );
      case "set_cart_item":
        return cartResponse(
          await execute(requestId, name, (span) =>
            setCartItem({ ...args, db: traceDatabase(db, span) }),
          ),
        );
      case "create_checkout":
        return cartResponse(
          await execute(requestId, name, (span) =>
            createCheckout({ ...args, db: traceDatabase(db, span) }),
          ),
        );
      case "get_checkout":
        return cartResponse(
          await execute(requestId, name, (span) =>
            getCheckout(traceDatabase(db, span), session, raw),
          ),
        );
      case "set_checkout_details":
        return cartResponse(
          await execute(requestId, name, (span) =>
            setCheckoutDetails({ ...args, db: traceDatabase(db, span) }),
          ),
        );
    }
  } catch {
    return cartResponse(
      cartFailure(
        "invalid_input",
        "The path identifier is invalid.",
        "Use a returned resource ID.",
      ),
    );
  }
}
