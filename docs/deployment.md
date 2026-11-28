# Cloudflare demo

Endpoint: **https://shopagent-mcp-demo.xlee33333.workers.dev/mcp**.
Health: **https://shopagent-mcp-demo.xlee33333.workers.dev/health**.

The Worker uses `wrangler.demo.jsonc` and the separate `shopagent-demo` D1 database. Local commands use `wrangler.jsonc` and `shopagent-catalog`. The demo uses simulated offers and Stripe Sandbox. It does not verify a person's identity or reserve stock.

## Provision

Use Node and pnpm versions from the root README. Log in to the target Cloudflare account with `pnpm exec wrangler login`. Review the account, Worker name, D1 ID, and HTTPS APP_URL in the demo configuration before deploying your own instance. Create your own database with `pnpm exec wrangler d1 create <database-name> --update-config=false` and put its ID in that configuration.

```sh
pnpm exec wrangler d1 migrations apply shopagent-demo --remote --config wrangler.demo.jsonc
pnpm catalog:prepare
pnpm exec wrangler d1 execute shopagent-demo --remote --config wrangler.demo.jsonc --file .local/catalog-seed.sql
```

Seeding replaces catalogue tables only. It preserves sessions, carts, checkouts, reviews, orders, and payment events. Keep the thirty-record ordinary catalogue on the remote demo. The synthetic evaluation catalogue belongs in local regression runs.

Register a Stripe **Sandbox** webhook destination at `https://<your-worker-origin>/webhooks/stripe`. Subscribe to `checkout.session.completed` and `checkout.session.expired`. Store that endpoint's signing secret. The local Stripe CLI signing secret belongs to the local listener.

Create ignored `.local/spec05/worker-secrets.json` with only `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. Set the first to a test API key and the second to this cloud endpoint's secret. Keep this private file out of terminals, screenshots, and Git. Upload it with the initial deployment:

```sh
pnpm exec wrangler deploy --config wrangler.demo.jsonc --secrets-file .local/spec05/worker-secrets.json
node scripts/remote-smoke.mjs
```

Later ordinary deployments preserve uploaded secrets. For rotation, use `pnpm exec wrangler secret put <name> --config wrangler.demo.jsonc` and enter the new value at the private prompt. Set keys only in the matching Sandbox. APP_URL controls payment return URLs and exact request-origin validation.

## Invite and revoke

```sh
pnpm session:create --remote
pnpm session:revoke <session_id> --remote
pnpm review:create <checkout_id> --remote
```

Session creation prints a random bearer token once. D1 stores its SHA-256 digest. It expires after 24 hours. Revocation blocks subsequent authorization checks. Give the credential to the intended reviewer through a private channel. It grants that session's cart and orders. It does not grant another session's records. Revocation does not cancel an already running request or delete an order.

Remote MCP discovery, calls, and Agent REST require the credential. CLI clients may omit Origin. A supplied Origin must equal APP_URL. The request authority must match APP_URL. Local unbounded sessions do not authorize remote requests.

Buyer review is separate. Its fifteen-minute capability is in the URL fragment. Keep it out of Agent prompts. The buyer opens the HTTPS link and confirms the visible exact quote. The Agent may then prepare a test payment. The test card is entered on Stripe's hosted page. `get_order` can report PAID only after a matching signed notification. The return page does not prove payment.

## GitHub deployment

The main-branch CI check job runs frozen installation, format, lint, types, tests, scorer checks, operator checks, and build. A dependent deployment job applies migrations, deploys, and checks hosted health plus unauthorized MCP/REST and foreign-origin rejection. Deployments use one concurrency group. Ordinary releases do not run catalogue seeding.

Create a scoped Cloudflare user API token for the target account. Grant Account permissions **Workers Scripts: Edit**, **D1: Edit**, and **Account Settings: Read**. Store it as repository Secret `CLOUDFLARE_API_TOKEN`. Use the GitHub Secrets UI or the private prompt from `gh secret set CLOUDFLARE_API_TOKEN`. The account ID is in the demo config. Stripe secrets stay in Cloudflare; GitHub does not need their values. A missing or expired deployment token fails the release.

Inspect actual results with `gh run list --workflow ci.yml` and `gh run view <run-id>`. A successful local build is not hosted deployment evidence.

## Operations and recovery

Remote API and review traffic uses the Cloudflare binding at 120 requests per 60 seconds per session or hashed client IP. Counters are approximate and local to Cloudflare locations. A 429 includes Retry-After and same-action retry guidance. This limiter is not a transaction lock. Database uniqueness and business version checks enforce write correctness. Signed Stripe delivery bypasses this interactive limiter.

Use `pnpm exec wrangler tail --config wrangler.demo.jsonc` for a private live trace. Application records correlate request ID, operation, order, and event. They omit credentials, capabilities, provider keys, payment links, contact, and address. Treat raw platform/client traces as private operator evidence. Publish only selected sanitized fields.

List versions with `pnpm exec wrangler versions list --config wrangler.demo.jsonc`. Roll back a Worker with `pnpm exec wrangler rollback <version-id> --config wrangler.demo.jsonc`. A Worker rollback does **not** roll back D1. Keep schema changes additive and compatible. Use D1 Time Travel and its verified restore workflow separately when database recovery is required. Review the target bookmark and retained acceptance orders before a restore. Do not use reseeding as order recovery.

## Remote acceptance

The public [discovery document](https://shopagent-mcp-demo.xlee33333.workers.dev/llms.txt) and [product feed](https://shopagent-mcp-demo.xlee33333.workers.dev/products.json) support GET without an invitation. They retain the configured host, Origin checks, and platform limiter. Feed reads use current D1 facts and `Cache-Control: no-store`. MCP and Agent REST remain invitation-protected. See the [agent guide](./agent-guide.md) for bounds and the shopping flow. CI smoke checks the complete ordinary feed and published documentation.

Run `pnpm eval:remote --paid-fixture .local/spec05/acceptance-private.json` after independently approving and paying a real remote Sandbox order. Four frozen tasks run three times each. Codex connects directly to hosted MCP. Cart cases use new invitations. The retained paid-order owner is used only for reads. Revoke evaluation invitations after each attempt. The runner checks actual MCP results and owned backend reads. Required gate: 12/12, no infrastructure failure, and unchanged normal Codex configuration.

Run the three existing local suites separately: catalogue 36 attempts, checkout 24, payments 18. Preserve the original tasks and gates. See [evaluation instructions](../evals/README.md). Real Inspector, buyer-browser payment, Stripe direct delivery, replay, remote SQL, CI, and safe trace checks complete the acceptance evidence.

## Schema cutover

The deployment job first publishes a short maintenance response with HTTP 503 and `Retry-After: 30`. It waits twenty seconds for active requests to finish, applies the D1 migrations, publishes the reviewed catalogue, then publishes the checked application. A bounded read-only health retry waits for the new deployment to become reachable before hosted smoke checks. Stripe retries a rejected webhook. Maintenance does not delete sessions or orders.

If migration or application deployment fails, requests remain paused. Repair the failing step and rerun CI. Do not publish the old application over an incompatible migrated schema. Spec08 keeps a private pre-migration backup of the affected tables and records their financial row counts before and after deployment.

The catalogue release updates product facts and search entries together. Existing offer amounts and order snapshots remain stored. A draft can become stale when its current product facts change. Read it again and rebuild it when the server requests a refresh.

## Website assets

`pnpm site:build` compiles English and Chinese Markdown into `site/dist/`. The Worker serves these assets after the host and origin check. Public pages do not query D1. Business routes retain their existing handlers.

`pnpm dev` builds the site before starting the local Worker. `pnpm site:dev` runs the standalone page preview. `pnpm site:check` tests link mapping, search, and copy logic. `pnpm check` also builds and validates all published routes.

The production origin serves `/`, `/docs/`, `/zh-cn/docs/`, and `/mcp`. GitHub Actions builds the site before deployment and verifies public pages and shopping behavior afterward. Worker requests and D1 use the current account quotas. Check usage before increasing traffic or changing the account plan.
