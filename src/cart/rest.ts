import { execute } from "../catalog/execute";
import { readJsonBody } from "../http/json-body";
import { startCheckout, getCheckout } from "./checkout";
import { cartFailure, type CartFailure } from "./contracts";
import { getCart, setCartItem, removeCartItem } from "./service";

function respond(result: { ok: boolean; error?: CartFailure["error"] }) {
  const code = result.error?.code;
  const status = result.ok
    ? 200
    : code === "UNAUTHENTICATED"
      ? 401
      : code === "RESOURCE_NOT_FOUND"
        ? 404
        : code === "VERSION_CONFLICT" || code === "IDEMPOTENCY_CONFLICT"
          ? 409
          : code === "STORAGE_UNAVAILABLE"
            ? 503
            : 400;
  return Response.json(result, { status });
}

export async function cartRest(
  request: Request,
  db: D1Database,
  requestId: string,
  session: string | null,
): Promise<Response> {
  const url = new URL(request.url);
  if (!session)
    return respond(
      cartFailure(
        "UNAUTHENTICATED",
        "A session credential is required.",
        "Connect with a provisioned bearer credential.",
      ),
    );
  if (url.search)
    return respond(
      cartFailure(
        "INVALID_INPUT",
        "Query parameters are not supported here.",
        "Use the documented path and JSON fields.",
      ),
    );
  const item = url.pathname.match(/^\/agent\/v1\/cart\/items\/([^/]+)$/);
  const checkout = url.pathname.match(/^\/agent\/v1\/checkouts\/([^/]+)$/);
  const method =
    url.pathname === "/agent/v1/cart" || checkout
      ? "GET"
      : item
        ? "PUT, DELETE"
        : url.pathname === "/agent/v1/checkouts"
          ? "POST"
          : null;
  if (!method) return new Response("Not found", { status: 404 });
  if (!method.split(", ").includes(request.method))
    return new Response("Method not allowed", {
      status: 405,
      headers: { Allow: method },
    });
  if (url.pathname === "/agent/v1/cart")
    return respond(
      await execute(requestId, "get_cart", () => getCart(db, session, {})),
    );
  try {
    if (checkout)
      return respond(
        await execute(requestId, "get_checkout", () =>
          getCheckout(db, session, {
            checkout_id: decodeURIComponent(checkout[1]),
          }),
        ),
      );
    const body = await readJsonBody(request);
    if ("response" in body) return body.response;
    if (item) {
      if (
        typeof body.input !== "object" ||
        !body.input ||
        Array.isArray(body.input) ||
        "variant_id" in body.input
      )
        return respond(
          cartFailure(
            "INVALID_INPUT",
            "Cart item body is invalid.",
            "Pass the variant ID only in the path.",
          ),
        );
      const input = { ...body.input, variant_id: decodeURIComponent(item[1]) };
      return request.method === "PUT"
        ? respond(
            await execute(requestId, "set_cart_item", () =>
              setCartItem(db, session, input),
            ),
          )
        : respond(
            await execute(requestId, "remove_cart_item", () =>
              removeCartItem(db, session, input),
            ),
          );
    }
    return respond(
      await execute(requestId, "start_checkout", () =>
        startCheckout(db, session, body.input),
      ),
    );
  } catch {
    return respond(
      cartFailure(
        "INVALID_INPUT",
        "The request identifier is invalid.",
        "Use a returned resource identifier.",
      ),
    );
  }
}
