# Local MCP clients

Run `pnpm db:setup`, then `pnpm dev`. Keep the Worker running. Endpoint: `http://127.0.0.1:8787/mcp`.

## MCP Inspector

Validated version: **2.16.0**.

```sh
pnpm inspect --cli http://127.0.0.1:8787/mcp --method tools/list --quiet
pnpm inspect --cli http://127.0.0.1:8787/mcp --method tools/call --tool-name search_products --tool-arg q=shampoo --quiet
pnpm inspect --cli http://127.0.0.1:8787/mcp --method tools/call --tool-name get_product --tool-arg product=OBF-0603084459384 --quiet
```

Discovery returns eight tools: the three catalogue tools plus `get_cart`, `set_cart_item`, `remove_cart_item`, `start_checkout`, and `get_checkout`. Results include structured facts and equivalent text content. Prices, stock, and delivery are simulated.

For the UI:

```sh
pnpm inspect --web --config docs/inspector.json
```

Open the local URL printed by Inspector. Keep its access token private. Connect `shopagent` and inspect or call the eight tools. Stop Inspector with `Ctrl+C`.

## Codex

Validated version: **codex-cli 0.172.0**. Use per-process settings. Do not run `codex mcp add` for verification.

With a standard existing Codex login, in PowerShell:

```powershell
codex exec --ignore-user-config --ephemeral --sandbox read-only --json `
  -c 'mcp_servers={shopagent={url="http://127.0.0.1:8787/mcp"}}' `
  'Use shopagent to find an in-stock shampoo below SGD 10. Do not use shell, files, browser, or delegation. State that sales conditions are simulated.'
```

`--ignore-user-config` omits normal settings. A custom model provider needs explicit per-process settings. The [evaluation runner](../scripts/run-evals.py) handles the existing provider without saving credentials. It records genuine requests and results through a temporary loopback forwarder. See [evaluation instructions](../evals/README.md).

Compare SHA-256 of the active `config.toml` before and after verification. Its directory is `CODEX_HOME` when set, otherwise the user's `.codex` directory. Leave this file unchanged. Raw client logs belong under ignored `.local/`. A model's final sentence alone is not connection evidence.

## Protocol and local boundary

### Session credentials

Run `pnpm session:create` after database setup. Keep the printed bearer token private. Set `SHOPAGENT_SESSION_TOKEN` in the terminal environment. For an isolated Codex process, extend its per-process MCP setting:

```toml
mcp_servers = { shopagent = { url = "http://127.0.0.1:8787/mcp", bearer_token_env_var = "SHOPAGENT_SESSION_TOKEN" } }
```

Pass that setting with `-c` as in the Codex example. Do not save it to normal configuration. Inspector CLI accepts `--header "Authorization: Bearer <local-token>"`. Keep commands and raw outputs with credentials private. The automated checkout evaluation supplies an isolated credential through each client's environment and removes its evaluation sessions afterward.

REST uses the same authorization header. There is no public session-creation HTTP endpoint. Different credentials own different carts. A checkout ID alone does not grant access. Session secrets have no account-login or email-verification meaning.

Official server/client SDK: **2.4.0**. Tests cover official Client connections, independent concurrent clients, stateless older-era initialization, malformed JSON, unknown methods, unknown tools, real tool calls, and REST/MCP consistency. Application code stores no MCP session state.

Allowed hostnames are `localhost`, `127.0.0.1`, and `[::1]`. SDK guards reject other Host and Origin hostnames. CLI clients can omit Origin. The development listener binds to loopback. These checks are not user authentication. Only Inspector and Codex have been manually checked.
