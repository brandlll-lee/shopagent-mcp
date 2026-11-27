# Spec 08 status

| Field             | Value                                                         |
| ----------------- | ------------------------------------------------------------- |
| Status            | In progress                                                   |
| Updated           | 2026-11-27                                                    |
| Baseline revision | `f4ee77b`                                                     |
| Requirements      | [spec.md](./spec.md)                                          |
| Design            | [design.md](./design.md)                                      |
| Research          | [research.md](./research.md)                                  |
| Implementation    | Working tree; local gates pass; real-agent acceptance running |

## Delivery

The user approved full implementation. The code exposes twelve tools. It implements explicit owned carts, atomic checkout identity, controlled details revisions, payment freezing and safe historical migration. Structured traces cover Worker, business, D1 and Stripe operations. Public guides and affected regression callers use the new contract.

| Task                                                | State       |
| --------------------------------------------------- | ----------- |
| Inspect baseline and freeze requirements            | Complete    |
| Record failing lifecycle tests, then implement      | Complete    |
| Verify cart identity, checkout locks and revisions  | Complete    |
| Verify payment recovery, races and signed events    | Complete    |
| Test populated migration and preserve local records | Complete    |
| Update REST, MCP, operators and documentation       | Complete    |
| Freeze eight development and four reserved goals    | Complete    |
| Run 24 development and 12 reserved trials           | In progress |
| Run affected regression checks                      | Pending     |
| Commit, push, CI, deployment and hosted trace       | Pending     |

## Current evidence

- The first five lifecycle tests failed because `createCart` was absent. The same tests passed after implementation.
- `pnpm check`: 93 TypeScript tests, 52 Python tests and 4 operator tests passed. These are deterministic tests, not 149 agent trials.
- `pnpm build`: Worker dry-run passed.
- Local migration preserved all 117 original checkout records, 46 payment orders and one payment event. Stored snapshots, digests, key bindings and Stripe references match the backup. Foreign-key validation found no errors.
- The hosted pre-migration inventory contains 108 sessions, 108 carts, one checkout, one approval, one payment order and one payment event. The affected tables were backed up privately before deployment.
- A preflight Agent batch passed two tasks before it was stopped to finish trace and contract checks. Its interrupted rows remain invalid. It is not the acceptance batch.

## Evidence boundaries

Tanatasa tests describe observable behavior, not its internal database implementation. Spec07's 41/42 development and 18/18 reserved results remain historical. New results will be reported separately. The reserved cases share an author with development cases.

No secrets, personal records or private links belong in committed evidence. Normal OpenCode and Codex configuration must remain unchanged. The project does not capture provider-internal timing or model reasoning.

## Evaluation correction

The first single-turn acceptance candidate included a valid task failure for L08: two correct checkout summaries and zero orders. The model correctly requested independent buyer approval. The fixture had approved privately but had not delivered a continuation message. The corrected case uses two user turns in the same isolated session, with actual independent review between them. Backend rules and final-state grading are unchanged. The original failed/interrupted batch is retained.

The two-turn pilot then exposed a product defect: `get_checkout` returned `NEEDS_BUYER_APPROVAL` after persisted buyer approval. A new D1 test first failed with that result. The implementation now reads approval for the current snapshot and returns `READY_FOR_PAYMENT` only while approval is valid. The test also checks that changing delivery details invalidates readiness. All eleven payment integration tests passed. The repeated two-turn pilot created two independent pending orders and passed both task and trace checks. Payment authorization remains enforced in `prepare_payment`.

The first complete development batch passed 24/24. Its reserved run exposed evaluation defects. The scorer called a user-supplied inaccessible cart ID invented, and the context attached an unrelated product target to a current-basket request. It also classified zero checkouts as duplicates. New failing scorer/context tests now cover these boundaries. Required faults that are not exercised now make a trial invalid. Frozen task files and backend rules are unchanged. Both sets are rerun against the corrected candidate. The interrupted reserved report remains retained; these reserved cases no longer represent unseen tasks.
