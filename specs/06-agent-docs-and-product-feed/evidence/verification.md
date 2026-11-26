# Spec 06 Verification

Checked on 2026-11-26. Implementation revision: `3ab6edf700075fdc44a2f5b31a53737e7e777d2c`. Final acceptance remains open for the payment regression.

## Delivered behavior

[Discovery](https://shopagent-mcp-demo.xlee33333.workers.dev/llms.txt) identifies the platform, links to published instructions, and states the demo limits. The [product feed](https://shopagent-mcp-demo.xlee33333.workers.dev/products.json) reads the existing D1 catalogue. The ordinary catalogue has thirty unique variants across pages of twenty and ten entries. D1 sorts by package price and variant ID. Reads use `Cache-Control: no-store`.

The [agent guide](../../../docs/agent-guide.md) explains the ten tools, invitation setup, package quantities, cart versions, action keys, independent buyer approval, uncertain results, and verified order state. Both READMEs link to it. MCP and Agent REST still require invitations. Public reads contain no owned shopping or payment records.

## Deterministic checks and deployment

`pnpm check` passes: 78 TypeScript/D1/HTTP tests, 29 Python tests, and four script tests. `pnpm build` passes. [Check evidence](./verification.json) records red-cycle hashes.

The actual OpenCode client exposed a result-contract defect: existing tools declared only successful output while returning structured domain failures. All ten tools now declare their real result branches. A real MCP test validates observed catalogue, cart, and payment failures and rejects malformed results.

[Implementation CI](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45768496421) passed checks, build, migration, deployment, and hosted smoke. Smoke verified four published documents, thirty feed variants, two pages, protected MCP/REST responses, and foreign-Origin rejection. Agent Browser independently opened the hosted discovery and published guide.

## Real-agent gates

| Suite              | Result                           | Acceptance                       |
| ------------------ | -------------------------------- | -------------------------------- |
| Catalogue          | 36/36                            | Passed                           |
| Cart and checkout  | 24/24                            | Passed                           |
| Hosted MCP         | 12/12                            | Passed                           |
| Discovery and feed | 6/6                              | Passed                           |
| Stripe payment     | 3/18; 15 infrastructure failures | Open: official DeepSeek HTTP 402 |

[Evaluation evidence](./evaluations.json) records actual revisions, client/model versions, task/schema digests, durations, and scores. Frozen tasks, answer fields, scorer rules, and thresholds remain unchanged. The client is OpenCode 1.19.0 with official `deepseek/deepseek-flash`, [DeepSeek V4.1 Flash](https://api-docs.deepseek.com/quick_start/pricing).

Discovery acceptance records actual public HTTP reads, document body hashes, feed continuation, and authenticated catalogue calls. Payment acceptance creates actual Stripe Sandbox sessions. It reuses the independently paid fixture only for reads. Lost-acknowledgement tests replace a real successful response with controlled uncertainty. They do not simulate a physical outage.

Failed baselines remain private: Codex provider HTTP 402, Terra timeouts, OpenCode output-contract failures, payment-instruction failures, error-event normalization failures, and the latest official DeepSeek balance failure. OpenCode error events now retain the actual structured backend error. Payment instructions require a real preparation attempt when requested and distinguish proposal state from separate buyer approval. No scorer threshold was relaxed.

## Isolation and information handling

Each attempt uses independent OpenCode config, data, cache, and state directories. Built-in tools, external plugins, and sharing are disabled. Only the required project MCP connections are enabled. Credentials use runtime environment references and transport authentication. They are excluded from prompts and business-tool arguments. Test contact and address data are fictional.

The [compliance record](./compliance.json) covers the isolated OpenCode phase and current repository files. A scan of 195 tracked or unignored files matched zero known private values. The ordinary local catalogue was restored after evaluation.

Successful attempts record pre-execution checks and unchanged normal Codex/OpenCode configuration hashes in private `isolation.json` files. HTTP and MCP evidence uses actual responses. Published summaries omit credentials, capabilities, personal data, payment links, and raw answers. Full evidence remains under ignored `.local/`.

## Operating limits

Offers, stock, and delivery are simulated. Payments use Stripe Sandbox. Manual invitation credentials are not MCP OAuth. Feed pages do not share a transaction snapshot. The fixed evaluation suite does not establish production reliability. Current acceptance is incomplete until the payment regression passes.
