import {
  createMcpHandler,
  hostHeaderValidationResponse,
  originValidationResponse,
} from "@modelcontextprotocol/server";
import { createServer } from "./mcp/server";

const handler = createMcpHandler(createServer);
const localHosts = ["localhost", "127.0.0.1", "[::1]"];

export default {
  async fetch(request: Request): Promise<Response> {
    const started = performance.now();
    const path = new URL(request.url).pathname;
    const response =
      path === "/mcp"
        ? (hostHeaderValidationResponse(request, localHosts) ??
          originValidationResponse(request, localHosts) ??
          (await handler.fetch(request)))
        : new Response("Not found", { status: 404 });
    console.info(
      JSON.stringify({
        request_id: crypto.randomUUID(),
        method: request.method,
        path,
        status: response.status,
        duration_ms: performance.now() - started,
        ...(response.status >= 400
          ? { error: path === "/mcp" ? "mcp_http_error" : "not_found" }
          : {}),
      }),
    );
    return response;
  },
} satisfies ExportedHandler;
