# MCP clients

For the task flow, start with the [agent guide](./agent-guide.md). Public `/llms.txt` links to instructions and `/products.json`. These two GET endpoints need no invitation. MCP tool discovery and business calls retain their existing access rules.

Run `pnpm db:setup`, then `pnpm dev`. Keep the Worker running. Endpoint: `http://127.0.0.1:8787/mcp`.

## MCP Inspector

Validated version: **2.16.0**.

```sh
pnpm inspect --cli http://127.0.0.1:8787/mcp --method tools/list --quiet
pnpm inspect --cli http://127.0.0.1:8787/mcp --method tools/call --tool-name search_products --tool-arg q=shampoo --quiet
pnpm inspect --cli http://127.0.0.1:8787/mcp --method tools/call --tool-name get_product --tool-arg product=OBF-0603084459384 --quiet
```

Discovery returns twelve tools: three catalogue tools and `create_cart`, `get_cart`, `set_cart_item`, `quote_cart`, `create_checkout`, `get_checkout`, `set_checkout_details`, `prepare_payment`, and `get_order`. Results include structured facts and equivalent text content. Prices, stock, and delivery are simulated.

For the UI:

```sh
pnpm inspect --web --config docs/inspector.json
```

Open the local URL printed by Inspector. Keep its access token private. Connect `shopagent` and inspect or call the twelve tools. Stop Inspector with `Ctrl+C`.

## Stripe Sandbox

Keep `.dev.vars` private. Add the test key from Stripe Dashboard. The placeholders below are not usable keys.

```text
STRIPE_SECRET_KEY=sk_test_REPLACE_LOCALLY
STRIPE_WEBHOOK_SECRET=whsec_REPLACE_LOCALLY
```

Start the listener for the same Sandbox as the API key:

```sh
stripe login
stripe listen --events checkout.session.completed,checkout.session.expired --forward-to http://127.0.0.1:8787/webhooks/stripe
```

Copy its signing secret to `STRIPE_WEBHOOK_SECRET`. Restart `pnpm dev` after changes. Keep the listener running during payment. Do not paste keys into chat, screenshots, commands, or Git. Deterministic tests do not call Stripe. Live API keys are rejected. Optional `APP_URL` is an HTTPS or loopback HTTP origin used for review origin checks and payment return URLs. Its default is `http://127.0.0.1:8787`.

1. Provision a session. Call `create_cart`, add goods, read `quote_cart`, and call `create_checkout` with the quoted total and supported Singapore details.
2. In a trusted terminal, run `pnpm review:create <checkout-id>`. Open the private `review_url` yourself. Confirm the visible exact quote. Keep this capability out of agent prompts.
3. Ask the agent to call `prepare_payment` with checkout ID, details version, expected total, and one action key. Approve the client's tool permission when requested. Browser approval and client tool permission are separate controls.
4. Open the returned hosted test URL. Use Stripe's official test card `4242 4242 4242 4242`, a future expiry, and any three-digit CVC. Use test details only.
5. Wait for the signed completed event. Read `get_order`. Only `PAID` proves a verified test payment. A return page never proves success.

Identical retries use the same key and fields. An expired unconfirmed review requires a new local grant. If approval expires before initial payment preparation, create and approve a fresh checkout. An expired payment also requires a fresh checkout and approval. Keep private fixtures and links under ignored `.local/`. Hosted deployment uses its own endpoint and signing secret. See [cloud deployment](./deployment.md).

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

## Hosted invited clients

Use `pnpm session:create --remote` in the operator terminal. Set the printed token as `SHOPAGENT_SESSION_TOKEN` privately. Use the Codex per-process setting below. Keep the rest of the isolated command above. Do not change normal Codex settings.

```toml
mcp_servers = { shopagent = { url = "https://shopagent-mcp-demo.xlee33333.workers.dev/mcp", bearer_token_env_var = "SHOPAGENT_SESSION_TOKEN" } }
```

Inspector can read a private config under ignored `.local/`. Copy `docs/inspector.json`, change the URL to the cloud endpoint, and add `headers.Authorization` with the private bearer value. Then run `pnpm inspect --cli --config .local/inspector-private.json --server shopagent --method tools/list --quiet`. Keep the actual header out of command arguments and public evidence. The checked cloud config returns twelve tools. An expired or revoked invitation returns 401.

Remote REST uses the same Authorization header. Buyer review stays outside MCP. This manual invitation flow is not automatic MCP OAuth. Inspector and Codex are the acceptance clients; other clients need separate verification.

## Shopping CLI

The dedicated `shopagent` CLI calls REST, independently of an Agent runtime. Start with `pnpm cli --help`. It uses the existing invitation and independent buyer-review flow. See [CLI installation and commands](./cli.md).

## Operator access

Ask the repository maintainer for a private invitation. The operator runs `pnpm session:create --remote`. The invitation expires after 24 hours. Store it in `SHOPAGENT_SESSION_TOKEN`; keep it out of URLs and prompts. Public documentation does not issue tokens.

## OpenCode

The evaluation runner uses the installed OpenCode client and the existing provider configuration. It starts a separate process with isolated configuration directories and passes MCP credentials through environment variables. Run `pnpm eval:cli` for the recorded task suite. See [evaluation setup](../evals/README.md).

## Cursor

Use the remote MCP URL above with a private Authorization header. Follow [Cursor MCP configuration](https://cursor.com/docs/context/mcp). Cursor has not been included in this project's recorded client acceptance. Keep any local MCP configuration containing a token outside Git.
