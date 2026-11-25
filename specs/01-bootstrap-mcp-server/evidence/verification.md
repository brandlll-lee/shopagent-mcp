# Spec 01 Verification

Verification date: 2026-11-25. Time zone: Asia/Shanghai.

## Code and environment

- Initial Spec commit: `c5d9e18b7c43d3b3889774cb7ff143706d28b1d8`.
- Implementation commit: `7d1d9ec1bce6106152802b04a61bd73c86a19592`.
- Clean checkout revision: `1dee3e222cef01f9e48fce507f2cf6f57997fea5`.
- Acceptance integration commit: `ec18cf5fc2c04b74b801c4acf3adb9bdbe8ca423`.
- Environments: Windows for local checks; `ubuntu-latest` for hosted GitHub CI.
- Node.js `22.23.4`; pnpm `10.20.0`.
- MCP Server and Client SDKs `2.4.0`; Inspector `2.16.0`.
- Wrangler `4.168.0`; Vitest `5.1.1`; Cloudflare Vitest plugin `1.9.2`.
- TypeScript `7.0.2`; Biome `2.6.9`; Codex CLI `0.172.0`.

Development checks used a temporary isolated toolchain. The system Node.js and pnpm installations stayed unchanged. See the lockfile for exact project dependencies.

The client connection checks used the same application source as the clean checkout revision. The final bootstrap fix changed line ending rules and document formatting only.

## SDD and TDD

The Spec was committed before implementation. The following table records actual failed and passed checks during development. It supplements command output.

| Behavior               | Observed failure                                                         | Result after implementation                                     |
| ---------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Unknown route          | Expected 404; received 501.                                              | Returns 404.                                                    |
| Request completion log | Expected one log; received none.                                         | Writes one structured log. Sensitive markers are absent.        |
| MCP connection         | Endpoint returned 404. The official client could not connect.            | The official client connects and receives an empty tool list.   |
| HTTP source boundary   | A malicious source did not receive the required 403.                     | SDK validation returns 403. Valid requests pass.                |
| Clean checkout         | Windows line conversion and document formatting failed the format check. | LF attributes and formatted documents pass in a clean checkout. |

The final automated suite has two test files and 13 tests. Tests use the Workers runtime and the official Client SDK. Client requests pass through the Worker HTTP entry point.

## Clean checkout

Create an independent clone from local Git. The initial directory has no `node_modules`. Use the fixed environment to run:

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm build
```

All three commands returned exit code 0. `pnpm check` covered format, static, type, and test checks. The bundle size was 672.71 KiB, or 133.98 KiB with gzip. Wrangler reported dry-run completion.

The lockfile SHA-256 stayed unchanged. Checks produced no tracked file differences. The temporary clone was removed.

See [clean-validation.txt](./clean-validation.txt) for command output. See [clean-validation.json](./clean-validation.json) for timestamps, exit codes, and hashes.

## Local startup and shutdown

Run `pnpm dev`. Observe Wrangler ready at `127.0.0.1:8787`. Query the tool list through real HTTP. Observe HTTP 200 and `tools: []`.

Press Wrangler's `x` key to stop normally. The process returns exit code 0. Run the same command again. The service becomes ready again. Inspector and Codex then connect to that service. Stop the service normally after validation.

## Inspector

This CLI command returned exit code 0:

```sh
pnpm inspect --cli http://127.0.0.1:8787/mcp --method tools/list --quiet
```

See [inspector-cli.json](./inspector-cli.json) for output. Web mode used a read-only server configuration for the same endpoint. Agent-browser checked the connection and saved a [screenshot](./inspector-tools.png).

Observed result: `Connected`, server `shopagent-mcp`, version `0.1.0`, protocol `2025-11-25`, and `Tools (0)`. The protocol panel shows an empty `tools/list` result.

Inspector's Session label is client UI information. Use SDK configuration and protocol header checks to determine server session behavior. The automated initialization test confirms that the older protocol response has no `Mcp-Session-Id` header.

## Codex

Run a separate `codex exec` process. Use `--ignore-user-config`, `--ephemeral`, a read-only sandbox, and per-run `mcp_servers` settings. Only the local endpoint is registered for this run. Pass the existing custom model provider through process settings and an environment credential.

A temporary loopback HTTP forwarder recorded only methods, correlation IDs, client information, and selected response fields. The actual path was Codex → `127.0.0.1:8788` → Worker `127.0.0.1:8787`.

Observed results:

1. `initialize` returned HTTP 200, the correct server identity, and protocol `2025-06-18`.
2. `notifications/initialized` returned HTTP 202.
3. `tools/list` returned HTTP 200 and `tools: []`.
4. Codex exited normally with code 0.
5. The user configuration SHA-256 matched before and after the run. No persistent project MCP configuration was created.

See the [sanitized transcript](./codex-connection.json) and [client instructions](../../../docs/clients.md). The model's final sentence is supplementary. It is not the sole proof of protocol success.

## Git and CI

`git check-ignore` verified `.env`, `.env.local`, `.dev.vars`, `.dev.vars.local`, `.local/`, `node_modules/`, and `dist/`.

The tracked file list was checked. Client credentials and raw client logs were excluded. Credential pattern scans found no matches.

Actionlint `1.7.12` checked `.github/workflows/ci.yml` and returned exit code 0. The current workflow runs frozen installation, unified checks, and dry-run bundling on pushes to `main`. Actions use fixed commit SHAs.

Remote repository: [brandlll-lee/shopagent-mcp](https://github.com/brandlll-lee/shopagent-mcp). The local implementation and acceptance commits are on `main`.

The first hosted push CI passed: [run 45610085379](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45610085379). The checked revision was `f1c32d6c0b73af9e212f346298b0fc4f814ab188`. Frozen installation, unified checks, all 13 tests, and dry-run bundling passed. See [github-push-ci.json](./github-push-ci.json).

The recorded PR CI also passed: [run 45610398365](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45610398365). Its event was `pull_request`, with source revision `10f19da7ea95bdbc043f2f29c5f2a5999847941f`. Installation, checks, and bundling passed. See [github-pr-ci.json](./github-pr-ci.json).

[PR #1](https://github.com/brandlll-lee/shopagent-mcp/pull/1) integrated the hosted acceptance records. It was merged at `2026-11-25T12:09:43Z` as `ec18cf5fc2c04b74b801c4acf3adb9bdbe8ca423`. Approved follow-up changes use direct commits to `main`.

## EDD boundary

This Spec verifies MCP protocol behavior and client compatibility. It has no business tools. It reports no shopping success rate, model cost, or task score. The first business tool Spec will define scored agent tasks.
