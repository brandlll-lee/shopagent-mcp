# Spec 01 Technical Design

## 1. Runtime boundary

```text
MCP Client / MCP Inspector
          |
          | HTTP: localhost:8787/mcp
          v
Cloudflare Worker
          |
          v
Official MCP handler
          |
          v
Fresh MCP Server
          |
          v
tools: []
```

Use one repository, one package, and one Worker. Define business data storage in the specifications that introduce data.

## 2. Technology choices

| Area                     | Choice                                                                                  |
| ------------------------ | --------------------------------------------------------------------------------------- |
| Language                 | TypeScript with strict type checks                                                      |
| Environment              | Node.js 22.23.4 for development; Cloudflare Workers at runtime                          |
| Package management       | pnpm with a fixed `packageManager` and a committed lockfile                             |
| MCP                      | Official MCP Server and Client SDKs                                                     |
| HTTP handling            | SDK `createMcpHandler` with a server factory, as used in the Cloudflare minimal example |
| Development and bundling | Wrangler                                                                                |
| Tests                    | Vitest with compatible Workers test support                                             |
| Format and static checks | Biome                                                                                   |
| CI                       | GitHub Actions on pushes to `main`                                                      |

The project pins these versions. See `pnpm-lock.yaml` for transitive dependencies.

| Dependency                        | Version           |
| --------------------------------- | ----------------- |
| Node.js / pnpm                    | 22.23.4 / 10.20.0 |
| MCP Server / Client SDK           | 2.4.0 / 2.4.0     |
| MCP Inspector                     | 2.16.0            |
| Wrangler                          | 4.168.0           |
| TypeScript                        | 7.0.2             |
| Vitest / Cloudflare Vitest plugin | 5.1.1 / 1.9.2     |
| Biome                             | 2.6.9             |
| Zod                               | 4.6.7             |

Versions come from published npm packages and their engine and peer dependency metadata. Frozen installation, type checks, and tests verify compatibility. Inspector's Node.js requirement determines the patch version.

The SDK provides protocol handling, transport, and HTTP validation functions. The application entry point selects the route, applies the guards, and records minimal request logs.

## 3. File responsibilities

Commit generated toolchain types when needed.

```text
src/
├── index.ts                     # Worker HTTP entry and completion logs
├── index.test.ts                # Route and log behavior tests
└── mcp/
    └── server.ts                # MCP server factory
tests/
└── mcp.integration.test.ts      # Official client checks through Worker HTTP
docs/
├── clients.md                   # Inspector and Codex connection instructions
└── inspector.json              # Local read-only Inspector server configuration
.github/workflows/ci.yml
.gitattributes
.gitignore
.node-version
biome.json
package.json
pnpm-lock.yaml
tsconfig.json
vitest.config.ts
worker-configuration.d.ts
wrangler.jsonc
README.md
README.zh-CN.md
```

Keep the existing `specs/` directory. Update this design when file responsibilities change.

## 4. Lifecycle

The Worker creates a reusable HTTP handler. The handler uses a factory to create an MCP server for requests.

The SDK's `createMcpHandler` provides the current discovery flow and a compatible Streamable HTTP path for older clients. Official client tests cover the current flow. A raw initialization test covers `2025-11-25`. Inspector negotiated `2025-11-25`. Codex negotiated `2025-06-18`. The application stores no session IDs. The tested older initialization response has no session header.

The factory declares only the `tools` capability. SDK request handler registration provides an empty `tools/list`. Unknown tool calls return `InvalidParams`. The SDK owns JSON-RPC dispatch.

Read the server version from `package.json`. Keep one version source.

Tests release clients, HTTP transports, and Worker test resources after each run.

## 5. HTTP logs

Generate a request ID for each request. Record the method, URL pathname, response status, and duration.

Use an explicit field allowlist for logs. Record stable error categories for failures. Return detailed SDK errors through the standard protocol response.

This Spec uses minimal HTTP logs. Later tool call traces will record their own observable results.

## 6. Verification and delivery boundary

`pnpm check` runs format, static, type, and test checks. `pnpm build` runs Wrangler dry-run.

CI runs these commands after a push to `main`. Deliver approved changes directly to `main`. Cloud deployment requires separate authorization.

Run local checks before recording actual client connections. Report hosted CI results only from real GitHub Actions runs.

Call the SDK's Host and Origin validation functions directly. Allowed hostnames are `localhost`, `127.0.0.1`, and `[::1]`. Origin validation uses the SDK's hostname rules. CLI requests may omit Origin. The development listener binds to `127.0.0.1`.

Codex validation uses a separate process and `--ignore-user-config`. Per-run settings register only the local `shopagent` endpoint. Pass the existing custom model provider through per-run settings and process environment variables. A temporary loopback forwarder records protocol fields only. Compare the user configuration SHA-256 before and after validation. Keep client credentials outside the project.
