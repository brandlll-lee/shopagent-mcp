import {
  createMcpHandler,
  hostHeaderValidationResponse,
  originValidationResponse,
} from "@modelcontextprotocol/server";
import { catalogRest } from "./catalog/rest";
import { cartRest } from "./cart/rest";
import { resolveSession } from "./cart/session";
import { createServer } from "./mcp/server";

const localHosts = ["localhost", "127.0.0.1", "[::1]"];

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const started = performance.now();
    const requestId = crypto.randomUUID();
    const path = new URL(request.url).pathname;
    const catalogue = path.startsWith("/agent/v1/products");
    const known =
      path === "/mcp" ||
      catalogue ||
      path.startsWith("/agent/v1/cart") ||
      path.startsWith("/agent/v1/checkouts");
    async function dispatch() {
      try {
        const session = catalogue
          ? null
          : await resolveSession(env.DB, request.headers.get("authorization"));
        return path === "/mcp"
          ? await createMcpHandler(() =>
              createServer(env.DB, requestId, session),
            ).fetch(request)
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
      ? (hostHeaderValidationResponse(request, localHosts) ??
        originValidationResponse(request, localHosts) ??
        (await dispatch()))
      : new Response("Not found", { status: 404 });
    console.info(
      JSON.stringify({
        event: "http",
        request_id: requestId,
        method: request.method,
        path: path.replace(
          /^(\/agent\/v1\/(?:checkouts|cart\/items))\/[^/]+$/,
          "$1/:id",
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
