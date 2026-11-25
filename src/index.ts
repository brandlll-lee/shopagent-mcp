import {
  createMcpHandler,
  hostHeaderValidationResponse,
  originValidationResponse,
} from "@modelcontextprotocol/server";
import { catalogRest } from "./catalog/rest";
import { createServer } from "./mcp/server";

const localHosts = ["localhost", "127.0.0.1", "[::1]"];

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const started = performance.now();
    const requestId = crypto.randomUUID();
    const path = new URL(request.url).pathname;
    const known = path === "/mcp" || path.startsWith("/agent/v1/products");
    const response = known
      ? (hostHeaderValidationResponse(request, localHosts) ??
        originValidationResponse(request, localHosts) ??
        (path === "/mcp"
          ? await createMcpHandler(() => createServer(env.DB, requestId)).fetch(
              request,
            )
          : await catalogRest(request, env.DB, requestId)))
      : new Response("Not found", { status: 404 });
    console.info(
      JSON.stringify({
        event: "http",
        request_id: requestId,
        method: request.method,
        path,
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
