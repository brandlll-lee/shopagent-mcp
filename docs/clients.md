# Local MCP clients

Start the Worker with `pnpm dev`. Keep that terminal open. The endpoint is `http://127.0.0.1:8787/mcp`.

## MCP Inspector

Validated version: **2.16.0**.

For a CLI check:

```sh
pnpm inspect --cli http://127.0.0.1:8787/mcp --method tools/list --quiet
```

The result is `{"tools":[]}`.

For the web UI:

```sh
pnpm inspect --web --config docs/inspector.json
```

Open the local URL printed by Inspector. Keep its access token private. Enable the `shopagent` connection. The UI must show a connected server and an empty tool list. Stop Inspector with `Ctrl+C`.

The checked UI negotiated MCP `2025-11-25`. See the [screenshot](../specs/01-bootstrap-mcp-server/evidence/inspector-tools.png).

## Codex

Validated version: **codex-cli 0.172.0**.

Use a separate process with a per-run server configuration. Do not run `codex mcp add` for this check.

In PowerShell, with an existing standard Codex login:

```powershell
codex exec --ignore-user-config --ephemeral --sandbox read-only --json `
  -c 'mcp_servers={shopagent={url="http://127.0.0.1:8787/mcp"}}' `
  'Report whether any shopping tools are available. Do not use shell, files, browser, or delegation.'
```

`--ignore-user-config` omits user settings. A custom model provider must be passed through per-run settings. The validation on this machine used the existing provider through process-only settings and an environment credential. It did not save provider credentials in the project.

Compare the SHA-256 of the active `config.toml` before and after the check. Its location is `$CODEX_HOME/config.toml` when `CODEX_HOME` is set. Otherwise it is `$HOME/.codex/config.toml`. Leave that file unchanged. Keep raw client logs in the ignored `.local/` directory.

The recorded run used a temporary loopback forwarder on port `8788`. It forwarded requests to the real Worker on `8787`. It recorded only protocol fields. The transcript proves `initialize`, `notifications/initialized`, and `tools/list`. The server returned `shopagent-mcp` version `0.1.0` and `tools: []`. The client negotiated MCP `2025-06-18`.

See the [sanitized transcript](../specs/01-bootstrap-mcp-server/evidence/codex-connection.json). A model's final sentence alone is not connection evidence. An empty tool list gives Codex no shopping tool to invoke.

## Protocol and lifecycle

The official server and client SDK versions are **2.4.0**. The current client discovery flow and a `2025-11-25` initialization request are covered by automated tests. The SDK handler supplies the compatible transport path for older clients. The application stores no MCP session state. The tested `2025-11-25` response has no `Mcp-Session-Id` header.

Allowed local hostnames are `localhost`, `127.0.0.1`, and `[::1]`. SDK guards reject other Host and Origin hostnames. Clients can omit Origin. The development listener binds to `127.0.0.1`.

Only Inspector and Codex have been checked manually. Automated tests use the official Client SDK through the Worker HTTP entry point.
