# ShopAgent MCP

[简体中文](./README.zh-CN.md)

An MCP server for AI-assisted shopping. External clients such as Codex provide the agent runtime. This project provides the server.

## Status

Spec 01 provides a local Cloudflare Worker with an MCP HTTP endpoint. It supports initialization, `ping`, and `tools/list`. The tool list is empty. Shopping tools belong to later specifications.

MCP Inspector and Codex have connected to the local server. GitHub Actions has passed on `main`, including frozen installation, 13 tests, type checks, and Worker bundling. See the [CI run](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45610085379) and the [acceptance record](./specs/01-bootstrap-mcp-server/status.md).

## Requirements

- Node.js **22.23.4**, as set in `.node-version`.
- pnpm **10.20.0**, as set in `package.json`.

Local server development and automated checks need no Cloudflare account or API credentials. Codex validation uses an existing client account and can consume model usage.

## Quick start

From the project directory:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

The endpoint is **http://127.0.0.1:8787/mcp**. Stop Wrangler with `x` or `Ctrl+C`. Run `pnpm dev` again to restart it.

Use an MCP client to connect. Opening the endpoint as a normal web page does not perform MCP initialization.

## Connect a client

In a second terminal:

```sh
pnpm inspect --cli http://127.0.0.1:8787/mcp --method tools/list --quiet
```

Expected result:

```json
{ "tools": [] }
```

See [client instructions](./docs/clients.md) for the Inspector web UI and isolated Codex validation.

## Development checks

| Command                                           | Purpose                                     |
| ------------------------------------------------- | ------------------------------------------- |
| `pnpm install --frozen-lockfile`                  | Install locked dependencies.                |
| `pnpm dev`                                        | Start the local Worker.                     |
| `pnpm format:check`                               | Check file format.                          |
| `pnpm lint`                                       | Run static checks.                          |
| `pnpm types`                                      | Generate Worker runtime and binding types.  |
| `pnpm typecheck`                                  | Generate Worker types and check TypeScript. |
| `pnpm test`                                       | Run the Worker HTTP tests once.             |
| `pnpm check`                                      | Run format, lint, type, and test checks.    |
| `pnpm build`                                      | Bundle the Worker with Wrangler dry-run.    |
| `pnpm inspect --web --config docs/inspector.json` | Open the Inspector web UI.                  |

The CI workflow runs frozen installation, `pnpm check`, and `pnpm build` on pushes to `main`.

## Project structure

```text
src/index.ts                    Worker route, HTTP guards, request logs
src/mcp/server.ts               MCP server factory
src/index.test.ts               Route, guard, and log tests
tests/mcp.integration.test.ts   Official client and protocol tests
docs/                          Client instructions
specs/                         Requirements, status, and evidence
.github/workflows/ci.yml        CI checks
```

## Local HTTP boundary

The Worker listens on `127.0.0.1`. SDK guards allow the hostnames `localhost`, `127.0.0.1`, and `[::1]`. Requests with an Origin header must use an allowed hostname. CLI clients may omit Origin. These checks do not provide user authentication.

The SDK handler uses a fresh server factory. This application does not store MCP session state. Application logs contain request ID, method, pathname, status, and duration. They omit request bodies, query strings, and credential headers. An HTTP 200 can still contain a JSON-RPC error.

## Delivery process

Major changes start in a numbered English [specification](./specs/README.md). Approved changes use direct commits to `main`. Tests verify deterministic behavior. Agent task evaluations start with the first business tool specification. The current bootstrap has no shopping task score.
