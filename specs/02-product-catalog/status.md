# Spec 02 Status

| Field                   | Value                                                   |
| ----------------------- | ------------------------------------------------------- |
| Status                  | In Progress                                             |
| Updated                 | 2026-11-25                                              |
| Implementation revision | Working tree; tests and implementation in progress      |
| Blockers                | None. Implementation and direct main delivery approved. |

Proposal: [spec.md](./spec.md). Sources and design findings: [research.md](./research.md).

## Tasks

- [x] Review scope, data volume, tool contracts, and evaluation gate.
- [x] Define fixture schemas, normalization cases, and agent task expectations.
- [x] Add local D1 migrations and repeatable seed loading.
- [x] Implement catalogue search and product detail with behavior tests.
- [x] Register three MCP tools and shared REST adapters.
- [x] Add correlated tool-call logs and trust-boundary checks.
- [ ] Verify Inspector and isolated Codex calls.
- [ ] Run and score the fixed agent evaluation set.
- [x] Update bilingual READMEs and English tool documentation.
- [ ] Commit approved work to `main` and verify hosted CI.

## Verification

AC-001 through AC-015: implementation checks in progress; 38 TypeScript tests, format, lint, type checks, and Worker build pass. The deterministic scorer has four tests. Real isolated Codex pilot: PASS, with genuine get_product call and unchanged config. AC-016 and AC-017: full client and 36-attempt evaluation pending. AC-018: hosted CI pending.

Research checks completed: current source inspection, Exa official-document research, agent-browser reads, and public read-only Tanatasa schema and search requests. These checks establish the proposal basis. They do not count as implementation acceptance.

## EDD baseline

The first fixed 36-attempt run passed 35 tasks. One clarification-only response returned an empty offer_source instead of the required simulated label. It created no purchase and returned no incorrect product facts. The strict zero-metadata-violation gate failed. The final-answer schema now declares the constant simulated offer source. Prompts, catalogue, expected IDs, prices, scorer, and pass thresholds stay fixed. Repeat all 36 attempts against the updated answer contract. Preserve the first run in evidence/evaluation-baseline.json.
