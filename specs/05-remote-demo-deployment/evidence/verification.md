# Spec 05 Verification

Verified on 2026-11-26. Runtime implementation: `eb1c5e564abeb0cecfb096f85d3242d7c84384fc`. The completion commit adds acceptance evidence and clarifies the evaluation answer prompt.

## Hosted system

- MCP: https://shopagent-mcp-demo.xlee33333.workers.dev/mcp
- Health: https://shopagent-mcp-demo.xlee33333.workers.dev/health
- Worker: `shopagent-mcp-demo`; independent D1: `shopagent-demo`.
- Five migrations applied. Thirty Open Beauty Facts products and variants. Offers are simulated.
- [Hosted CI](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45703935825): check, build, migration, actual deployment, and hosted smoke all passed.
- Hosted CI Worker version: `a8d88ba7-968b-441a-a75c-14981fde6b66`.

## Deterministic checks

`pnpm check` passed: 70 TypeScript/D1/HTTP tests, 15 Python scorer tests, and two operator tests. `pnpm build` passed. Red-cycle hashes are in [verification.json](./verification.json). A Windows temporary-cache startup failure happened before test execution; the unchanged suite passed on retry. Hosted Linux checks also passed.

Coverage includes credential expiry/revocation, local lifecycle compatibility, exact hosted authority/Origin, protected MCP/catalogue access, separate owners, structured 429 guidance, signed webhook handling outside the interactive limiter, and operator command target/argument checks. The limiter rejection test uses a controlled platform binding. Real cloud configuration supplies the actual rate-limit binding.

## Real-agent gates

| Suite             | Result | Evidence                        |
| ----------------- | ------ | ------------------------------- |
| Catalogue         | 36/36  | [Report](./catalog-evals.json)  |
| Cart and checkout | 24/24  | [Report](./checkout-evals.json) |
| Stripe payment    | 18/18  | [Report](./payment-evals.json)  |
| Hosted direct MCP | 12/12  | [Report](./remote-evals.json)   |

Client: codex-cli 0.172.0. Model: gpt-6.1-sol, low reasoning. Local suites retained their frozen tasks and original gates. Hosted tasks ran directly against HTTPS MCP with independent invitations and no loopback forwarder. Final owned reads checked cart and order facts. Before/after configuration hashes match in every suite. No normal MCP configuration was changed.

The [remote baseline](./remote-contract-baseline.json) scored 9/12. The backend rejected every cross-owner read. The model repeated the provided ID while the answer contract requires null inaccessible-order fields. The runner prompt clarified that rule. Tasks, answer schema, and scorer were unchanged. The final hosted run used the ordinary thirty-record catalogue. Task/schema and runner hashes are recorded.

## Payment and persistence

The operator created a private remote review. A real browser displayed the exact quote and submitted buyer approval. Stripe hosted the actual test card form. The official test card completed a Sandbox payment of SGD 15.80. Stripe delivered the signed completed event directly to the HTTPS Worker. No local listener or payment simulator handled this acceptance.

Inspector 2.16.0 discovered all ten tools and called get_order. Its observed order was PAID, test mode, SGD 15.80, with stock_reserved=false. See [Inspector evidence](./inspector.json).

The same Stripe event was resent to the cloud endpoint. SQL confirmed one event row and one order for that checkout. An identical original payment action returned the same PAID order with replayed=true. Reseeding preserved the acceptance session, cart, checkout, buyer review, order, and event. Remote expiry and revocation returned 401. Cross-owner order access returned 404/RESOURCE_NOT_FOUND. See [cloud acceptance](./cloud-acceptance.json).

## Trace and credentials

The [safe cloud trace](./traces.json) links HTTP requests, tool operations, and a signed payment event. The inspected raw platform trace and application-log sample matched zero known acceptance tokens, buyer capability, Stripe API/signing secrets, payment link, action key, contact email, or address. Only selected application fields are published. Private raw evidence remains in ignored .local.

The scoped Cloudflare deployment token was verified and stored as the GitHub Actions Secret. Its local transfer file was deleted. Real Stripe secrets are configured as Worker Secrets. A tracked/unignored-file scan matched zero known real private values.

## Operating limits

This is an invited Sandbox demo. Manual bearer configuration is not MCP OAuth. Platform request counters are approximate. Database constraints enforce transaction correctness. Stock, shipping, and prices are simulated. These fixed suites do not establish production reliability. Worker rollback and separate D1 recovery are documented in [deployment instructions](../../../docs/deployment.md).
