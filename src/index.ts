import { createMcpHandler } from "@modelcontextprotocol/server";
import { version } from "../package.json";
import { cartRest } from "./cart/rest";
import { resolveSession } from "./cart/session";
import { catalogRest } from "./catalog/rest";
import { createServer } from "./mcp/server";
import {
  limitRequest,
  requestBoundary,
  type RemoteConfig,
} from "./http/boundary";
import { paymentHttp } from "./payment/http";
import { paymentWebhook } from "./payment/webhook";

export default {
  async fetch(request: Request, env: Env & RemoteConfig): Promise<Response> {
    const started = performance.now();
    const requestId = crypto.randomUUID();
    const path = new URL(request.url).pathname;
    const catalogue = path.startsWith("/agent/v1/products");
    const payment =
      path.startsWith("/agent/v1/orders") ||
      /^\/agent\/v1\/checkouts\/[^/]+\/payment$/.test(path) ||
      path.startsWith("/checkout/review/") ||
      path.startsWith("/payment/");
    const webhook = path === "/webhooks/stripe";
    const known =
      path === "/health" ||
      path === "/mcp" ||
      payment ||
      webhook ||
      catalogue ||
      path.startsWith("/agent/v1/cart") ||
      path.startsWith("/agent/v1/checkouts");
    async function dispatch() {
      try {
        const boundary = requestBoundary(request, env);
        if (boundary.response) return boundary.response;
        if (path === "/health")
          return request.method === "GET"
            ? Response.json(
                { status: "ok", version },
                { headers: { "Cache-Control": "no-store" } },
              )
            : new Response("Method not allowed", { status: 405 });
        if (webhook)
          return await paymentWebhook(request, env.DB, env, requestId);
        const session =
          catalogue && !boundary.remote
            ? null
            : await resolveSession(
                env.DB,
                request.headers.get("authorization"),
                boundary.remote,
              );
        if (boundary.remote) {
          const limited = await limitRequest(request, session, env);
          if (limited) return limited;
          if ((path === "/mcp" || path.startsWith("/agent/v1/")) && !session)
            return Response.json(
              {
                ok: false,
                error: {
                  code: "UNAUTHENTICATED",
                  message: "A valid invitation credential is required.",
                  guidance:
                    "Ask the operator for a current invitation and configure its bearer token.",
                },
              },
              {
                status: 401,
                headers: {
                  "WWW-Authenticate": 'Bearer realm="shopagent-demo"',
                  "Cache-Control": "no-store",
                },
              },
            );
        }
        return path === "/mcp"
          ? await createMcpHandler(() =>
              createServer(env.DB, requestId, session, env),
            ).fetch(request)
          : payment
            ? await paymentHttp(request, env.DB, requestId, session, env)
            : catalogue
              ? await catalogRest(request, env.DB, requestId)
              : await cartRest(request, env.DB, requestId, session);
      } catch {
        return Response.json(
          {
            ok: false,
            error: {
              code: "STORAGE_UNAVAILABLE",
              message: "Session storage is unavailable.",
              guidance:
                "Retry later with the same checkout action key after uncertain completion.",
            },
          },
          { status: 503 },
        );
      }
    }
    const response = known
      ? await dispatch()
      : new Response("Not found", { status: 404 });
    console.info(
      JSON.stringify({
        event: "http",
        request_id: requestId,
        method: request.method,
        path: path.replace(
          /^(\/(?:agent\/v1\/(?:checkouts|orders|cart\/items)|checkout\/review))\/[^/]+(\/payment|\/confirm)?$/,
          "$1/:id$2",
        ),
        status: response.status,
        duration_ms: performance.now() - started,
        ...(response.status >= 400
          ? {
              error:
                path === "/mcp"
                  ? "mcp_http_error"
                  : known
                    ? "catalog_http_error"
                    : "not_found",
            }
          : {}),
      }),
    );
    response.headers.set("X-Request-Id", requestId);
    return response;
  },
} satisfies ExportedHandler<Env>;
