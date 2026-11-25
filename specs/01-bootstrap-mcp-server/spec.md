# Spec 01: Bootstrap MCP Server

## 1. Goal and context

ShopAgent MCP provides shopping tools to external AI clients. Claude, Codex, or Cursor provides the agent runtime. This project runs the MCP server.

This Spec establishes the application code, dependencies, startup commands, and automated checks.

Deliver a Cloudflare Worker MCP service that runs locally. A developer must be able to install dependencies from a clean checkout, start the service, connect a client, and run checks.

Success means that a client connects to a real MCP service. Later specifications deliver shopping capabilities.

## 2. Delivery scope

| ID   | Deliverable                                                                      |
| ---- | -------------------------------------------------------------------------------- |
| D-01 | Project foundation with TypeScript, Cloudflare Workers, and the official MCP SDK |
| D-02 | Fixed runtime and package manager versions, with a dependency lockfile           |
| D-03 | Local `/mcp` HTTP endpoint                                                       |
| D-04 | MCP initialization, server information, ping, and tool listing                   |
| D-05 | Request isolation through a server factory                                       |
| D-06 | Protocol errors, route errors, and HTTP source checks                            |
| D-07 | Minimal HTTP request logs                                                        |
| D-08 | Format, static, type, and automated test checks                                  |
| D-09 | Worker bundle checks and main-branch CI                                          |
| D-10 | READMEs, client connection instructions, and actual verification evidence        |

### Scope boundary

The tool list is empty. Do not register `hello`, `echo`, or invented shopping tools.

Later specifications define product data, product tools, D1, carts, accounts, orders, Stripe, Resend, `/mcp/catalog`, business traces, model task evaluations, and public deployment.

Use local clients for connection checks. Local server development and automated checks need no Cloudflare API token, payment key, email key, or model API key. Codex validation uses an existing client account and its model usage.

## 3. Functional and engineering requirements

### REQ-001: Reproducible development environment

Record the supported Node.js and pnpm versions. Commit the lockfile. Support frozen dependency installation. Check and record the selected published versions during implementation.

Use Node.js 22.23.4 and pnpm 10.20.0. MCP Inspector 2.16.0 requires this Node.js patch version.

### REQ-002: Standalone Worker

A developer must be able to start the local Worker with the README commands. The default endpoint is `http://localhost:8787/mcp`. The process must stop normally and start again.

### REQ-003: Standard MCP endpoint

Provide Streamable HTTP interactions at `/mcp` through the official SDK. Handle the initialization flow required by the target clients.

The server name is `shopagent-mcp`. The server version must match the package version. Server instructions must accurately describe the current tools.

Record the SDK version, supported protocol versions, and tested client versions. Use actual connection results to document client protocol differences.

### REQ-004: Accurate tool capability declaration

Support `tools/list`. Its result must be `tools: []`. Return an SDK-defined protocol error when a client requests an unknown tool.

Declare only capabilities that the server supports.

### REQ-005: Request isolation

Create MCP servers through a factory. Independent requests must not reuse one server instance that holds request state.

Do not depend on an in-memory MCP session to restore subsequent requests. If the SDK uses a compatibility path, document its boundary in the design and client instructions.

### REQ-006: Error and route behavior

Return HTTP 404 for unknown paths. Let the SDK protocol handler reject malformed JSON, invalid JSON-RPC requests, and unknown protocol methods at `/mcp`.

Protocol errors must not terminate the Worker. Error responses must preserve the correlation IDs and error structure required by the SDK. Check HTTP status codes and JSON-RPC error codes separately.

### REQ-007: HTTP trust boundary

Enable the Origin and Host validation functions from the selected SDK or Cloudflare MCP handler.

Accept requests with an allowed local Origin. Reject malicious Origins. Allow valid CLI clients that omit Origin.

Record allowed local values in the client instructions. Exclude secrets and local environment files through `.gitignore`.

### REQ-008: Minimal HTTP request logs

Each request that reaches the application route must produce one application completion log. Include the request ID, method, path, HTTP status, and duration.

Record only the pathname. Do not log request bodies, query strings, Authorization, Cookie, or environment secrets. Use stable error categories for known failures.

The log describes the HTTP result only. HTTP 200 does not prove JSON-RPC success, tool success, or business success.

### REQ-009: Unified check commands

Provide these commands. Explain each command in the README.

| Command                          | Purpose                                                |
| -------------------------------- | ------------------------------------------------------ |
| `pnpm install --frozen-lockfile` | Install dependencies from the lockfile.                |
| `pnpm dev`                       | Start the local Worker.                                |
| `pnpm format:check`              | Check file format.                                     |
| `pnpm lint`                      | Run static checks.                                     |
| `pnpm typecheck`                 | Check TypeScript and Worker binding types.             |
| `pnpm test`                      | Run automated tests once.                              |
| `pnpm check`                     | Run format, static, type, and test checks in sequence. |
| `pnpm build`                     | Bundle the Worker with dry-run. Do not upload it.      |

### REQ-010: Protocol integration tests

Use the official MCP Client SDK through the real Worker HTTP boundary for connection and tool list requests.

Cover initialization, server information, ping, the empty tool list, request isolation, error recovery, routing, and HTTP source validation. Release servers, connections, and background resources after tests.

### REQ-011: Continuous integration

Run frozen installation, `pnpm check`, and `pnpm build` in GitHub Actions on pushes to `main`.

Use the same environment versions as the project. A failed check must return a nonzero exit code. CI must run without business secrets or cloud deployment credentials.

### REQ-012: Verifiable development and client documentation

Keep the sections, commands, and capability facts consistent between English `README.md` and Chinese `README.zh-CN.md`. Explain the project role, current capabilities, environment requirements, installation, startup, check commands, and shutdown.

Client instructions must provide the local URL, Inspector usage, and an actual verified external client configuration or command.

Use Codex for external client acceptance. Record its actual version and connection method. Mark other clients as verified only after testing them.

Run Codex validation in a separate process with per-run settings. Skip the user configuration. Check which servers are active. Compare the user configuration hash before and after validation. Do not write to the daily MCP configuration or create persistent project configuration. Use the existing account for login and model usage.

### REQ-013: Consistent Spec and delivery evidence

Maintain implementation tasks, check results, commit references, and CI links in `status.md`. Mark checks that have not run as `NOT RUN`. Match actual results to the checked code revision.

Do not report shopping success rates, model costs, or model evaluation scores for this Spec.

## 4. Interface contracts

| Interface                         | Input                                           | Success result                                    | Failure behavior                       |
| --------------------------------- | ----------------------------------------------- | ------------------------------------------------- | -------------------------------------- |
| `/mcp`                            | Supported MCP HTTP request and required headers | SDK-defined MCP response                          | SDK protocol or HTTP error             |
| Initialization                    | Client version and capabilities                 | Server identity, version, and actual capabilities | SDK behavior for incompatible versions |
| `ping`                            | Valid ping request                              | SDK-defined success response                      | Protocol rejection for invalid input   |
| `tools/list`                      | Valid list request                              | `tools: []`                                       | Protocol rejection for invalid input   |
| `tools/call` with an unknown name | Valid protocol request for an unknown tool      | None                                              | SDK-defined tool lookup error          |
| Other paths                       | Any request                                     | None                                              | HTTP 404                               |

This table defines observable behavior. Put SDK APIs, handlers, and configuration in `design.md`. Use the SDK's JSON-RPC dispatcher.

## 5. Acceptance scenarios and verification

| ID     | Requirements     | Preconditions and action                                                       | Required result                                                                   | Verification                     |
| ------ | ---------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- | -------------------------------- |
| AC-001 | REQ-001          | Run frozen installation in a clean checkout with the declared environment.     | Installation succeeds. The lockfile stays unchanged.                              | Clean installation record and CI |
| AC-002 | REQ-002          | Run `pnpm dev`, stop it, and start it again.                                   | Both instances accept connections and stop normally.                              | Local check                      |
| AC-003 | REQ-003          | Connect the official Client SDK to `/mcp`.                                     | Initialization succeeds with the correct server name and version.                 | Worker HTTP integration test     |
| AC-004 | REQ-003, REQ-004 | Send `ping` and `tools/list` from a connected client.                          | Ping succeeds. The tool list is empty.                                            | Worker HTTP integration test     |
| AC-005 | REQ-004          | Request an unknown tool.                                                       | A protocol error is returned. Subsequent requests remain usable.                  | Worker HTTP integration test     |
| AC-006 | REQ-005          | Connect two independent clients concurrently. Repeat tool list requests.       | Both receive correct results. Request state stays isolated.                       | Worker HTTP integration test     |
| AC-007 | REQ-006          | Send malformed JSON to `/mcp`.                                                 | The SDK returns an HTTP or parse error. A subsequent valid connection succeeds.   | HTTP integration test            |
| AC-008 | REQ-006          | Send an invalid JSON-RPC request and an unknown method.                        | Each returns the required error with the applicable correlation ID.               | HTTP integration test            |
| AC-009 | REQ-006          | Request an unknown path.                                                       | HTTP 404 is returned. Valid requests remain usable.                               | HTTP integration test            |
| AC-010 | REQ-007          | Send requests with an allowed local Origin, a malicious Origin, and no Origin. | Valid requests succeed. The malicious Origin is rejected.                         | HTTP integration test            |
| AC-011 | REQ-007          | Send requests with allowed and disallowed Host values.                         | Allowed hosts succeed. Disallowed hosts are rejected.                             | Handler or HTTP integration test |
| AC-012 | REQ-007          | Check Git ignore rules and staged files.                                       | Local environment files are ignored. Staged files contain no real secrets.        | Git checks                       |
| AC-013 | REQ-008          | Capture logs for successful, failed, and credential-marker requests.           | Completion fields are present. Credential, body, and query markers are absent.    | Log behavior tests               |
| AC-014 | REQ-009, REQ-010 | Run `pnpm check`.                                                              | All checks pass. The test process exits normally.                                 | Command record                   |
| AC-015 | REQ-009          | Run `pnpm build`.                                                              | Bundling succeeds. No upload occurs.                                              | Dry-run record                   |
| AC-016 | REQ-011          | Run hosted CI for a push to `main`.                                            | Frozen installation, checks, and bundling succeed without cloud or model secrets. | Actual Actions record            |
| AC-017 | REQ-012          | Connect Inspector by following the documentation.                              | Initialization succeeds. The client can query the empty tool list.                | Actual client record             |
| AC-018 | REQ-012          | Connect Codex by following the documentation.                                  | The server connects. Capability discovery agrees with the empty tool list.        | Actual client record             |
| AC-019 | REQ-013          | Review the Spec, status, commits, and CI evidence.                             | Every acceptance item has a real result and a traceable code revision.            | Document check                   |

## 6. SDD, TDD, and EDD

### SDD

Review this Spec before implementation. Match the implementation to these requirements. Update the requirements, design, and status when the approved scope changes.

### TDD

For routing, request logs, and input trust boundaries, write tests that expose missing behavior before implementation.

For SDK protocol behavior, use integration tests with the official client and real handler. Verify dependency installation and base configuration through command results.

### EDD

Use protocol and client connection acceptance for this bootstrap. There are no business tools for a model to select, so this Spec has no model task score.

Before implementing the first business tool, define natural-language tasks, expected results, scoring, and pass conditions in its Spec. A successful connection does not prove successful shopping.

## 7. Dependencies and delivery decisions

### Dependencies

- Local Node.js and pnpm.
- Compatible published Cloudflare Workers tools, MCP SDKs, and handlers.
- MCP Inspector and a local Codex client.
- A GitHub repository with Actions for hosted CI.

### Approved delivery decisions

- Deliver the MCP connection foundation with an empty tool list.
- Provide English and Chinese READMEs.
- Write specification documents in English.
- Validate Codex with isolated per-run settings.
- Use English Conventional Commit titles and detailed English bodies.
- Commit approved changes directly to `main` and verify hosted CI.
- Public cloud deployment belongs to a later Spec.

## 8. Completion conditions

All acceptance conditions must pass. Record actual evidence in `status.md`. Keep unverified client or Actions checks marked `NOT RUN`. Keep the Spec incomplete while required verification is missing.

Set the Spec to `Done` when the approved changes are on `main`, required hosted CI passes, and the evidence is complete.
