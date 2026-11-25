import {
  McpServer,
  ProtocolError,
  ProtocolErrorCode,
} from "@modelcontextprotocol/server";
import { name, version } from "../../package.json";

export function createServer(): McpServer {
  const server = new McpServer(
    { name, version },
    {
      instructions:
        "ShopAgent MCP is in bootstrap development. No shopping tools are available yet.",
    },
  );
  server.server.registerCapabilities({ tools: {} });
  server.server.setRequestHandler("tools/list", async () => ({ tools: [] }));
  server.server.setRequestHandler("tools/call", async () => {
    throw new ProtocolError(ProtocolErrorCode.InvalidParams, "Unknown tool");
  });
  return server;
}
