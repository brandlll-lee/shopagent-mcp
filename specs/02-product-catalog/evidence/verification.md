# Spec 02 Verification

Date: 2026-11-25. Application implementation: `1cf2356f210a8b38276197a869f3527330ed800a`. Final evaluation contract: `ec137d1e573040a99c91b151d0b1cd3761a3d472`.

## Deterministic verification

- `pnpm check`: PASS. Thirty-eight TypeScript tests and four Python scorer tests pass. Format, lint, Worker type generation, and TypeScript pass.
- `pnpm build`: PASS. Wrangler dry-run produces the Worker bundle and D1 binding.
- Clean local clone: frozen install, database migrations, seed, repeated seed, full checks, and build all pass. Lockfile stays unchanged. The clean clone has no tracked file changes. See [clean verification](./clean-validation.json).
- Normal catalogue: thirty source products and thirty variants. Full source-export gzip: 20,437,353 bytes. Source URL, download date, full-export digest, selected records, classification evidence, and simulated offers are checked in.
- Persistence: PASS. The same thirty IDs and dataset version remain after stopping and restarting the actual local Wrangler process. Evaluation fixtures are removed. See [persistence record](./persistence.json).

## TDD

Normalization, D1 search, detail/batch reads, and MCP/REST adapters each have recorded red/green cycles. Tests started with missing target behavior, then passed after implementation. Expanded tests cover unknown quantities, mass/volume/count units, filters, FTS input, exact unit-price ranking, pagination, domain errors, safe logs, and SDK contracts. See [cycle record](./tdd-cycles.json). Raw command logs remain ignored under `.local/`.

## Real clients

MCP Inspector 2.16.0 discovered and called all three tools. Captured structured results are linked from this directory. Actual Codex 0.172.0 processes connected through a loopback recorder to the real Worker. They executed all three tools. [Codex call evidence](./codex-calls.json) includes initialization and real calls/results. Normal configuration hashes stayed unchanged. No persistent MCP configuration was added.

## EDD

The fixed suite has twelve tasks, each repeated three times. Source facts, simulated offers, task prompts, expected IDs, scorer, and pass gate remain fixed across the two complete runs.

The [first run](./evaluation-baseline.json) passed 35/36. A clarification-only answer left the simulated offer-source label empty. The zero-violation gate failed. The final-answer schema now requires the fixed `simulated` label. The task outcomes and scoring were not relaxed.

The [final run](./evaluation-final.json) passed **36/36**, with zero unsupported-fact/constraint/metadata violations and zero infrastructure failures. It used `gpt-6.1-sol` with low reasoning effort and Codex 0.172.0. The result uses the fixed evaluation dataset `obf-2026-11-25-b8fd9a3430e2-eval`, including thirty real source records and two labelled synthetic test records.

There were **51 actual tool calls**: 33 details, 15 searches, and 3 batch searches. Tool errors: zero. Task latency ranged from 5.53 to 28.66 seconds; median 19.34 seconds. Acceptable-candidate recall in the first five results was 0.84 across the fifteen search-based task attempts. Detail-only tasks are excluded from this search metric. See [summary](./summary.json).

The output schema makes the fixed demo notice explicit. It does not force a correct product, price, quantity, stock decision, or payment flag. Those outcomes are checked from actual results. The suite is a small reproducible baseline, not a claim of general production reliability. Billing cost was not measured. Hidden model reasoning is not published.

## Acceptance mapping

| Acceptance     | Evidence                                                                                        |
| -------------- | ----------------------------------------------------------------------------------------------- |
| AC-001, AC-002 | Clean migration/seed/reseed and actual restart persistence.                                     |
| AC-003, AC-004 | Quantity worked examples, unknown preservation, unit-price order and rounding tests.            |
| AC-005         | ID/slug/SKU detail identity and unknown-product tests.                                          |
| AC-006, AC-007 | FTS/alias evaluation, fallback and hard-filter tests.                                           |
| AC-008         | Thirty distinct IDs across fixed pages, terminating next_page.                                  |
| AC-009         | Ordered shopping-list mapping and independent failure tests.                                    |
| AC-010, AC-011 | SDK discovery/schema/read-only checks, actual calls, and distinct error tests.                  |
| AC-012, AC-013 | Shared adapters, MCP/REST agreement, numeric/boolean coercion, SQL/FTS, and bounded-body tests. |
| AC-014         | HTTP/tool correlation and credential/query omission tests.                                      |
| AC-015         | Full local and clean-clone checks.                                                              |
| AC-016         | Inspector and genuine isolated Codex evidence; unchanged normal config.                         |
| AC-017         | Final 36/36 evaluation report.                                                                  |
| AC-018         | Bilingual READMEs and English documents delivered; hosted CI recorded in status.md.             |

Source product facts reproduced in evidence retain the data licence described in [data/README.md](../../../data/README.md). Merchant prices, stock, and delivery are simulated. The server remains local. Checkout and public deployment are outside this specification.

## Hosted CI

PASS: [GitHub Actions run 45629616563](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45629616563), main revision d00a88e7f0a00b4bf617d7d06a4272c0c52f1e25. Frozen dependency installation, complete source/protocol/scorer checks, and Worker build succeeded. The machine-readable job record is [hosted-ci.json](./hosted-ci.json).
