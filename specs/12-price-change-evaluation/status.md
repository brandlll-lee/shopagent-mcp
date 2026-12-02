# Spec 12 status

| Field               | Value                                      |
| ------------------- | ------------------------------------------ |
| Status              | Complete                                   |
| Updated             | 2026-12-02                                 |
| Evaluated candidate | `3d4ed3725fba162b53113f1c8f6705b52e547efa` |
| Baseline            | `65e02c625df8e2b30322e218981e3384a9bb71af` |
| Blockers            | None.                                      |

## Delivered behavior

The [requirements](./spec.md) and [design](./design.md) cover cart accuracy and approval after a price change. All six cases, both interfaces and three repetitions have recorded results. See the [evidence report](./evidence/README.md).

`create_checkout` can replace an eligible price-stale draft on the same locked cart. The transaction supersedes the old draft, revokes its review and creates the replacement. It retains buyer details and requires new approval. Normal locks, ownership, product facts, payment recovery and exact request replay remain enforced.

The runner uses isolated D1 and real MCP or CLI calls. It commits price changes before forwarding payment requests. It records ordered buyer decisions and linked service traces. User-authorized review is explicitly `ai_assisted`. No independent human review is claimed.

## Tasks

| Task                                           | Result                                                 |
| ---------------------------------------------- | ------------------------------------------------------ |
| English Spec 12 and case definitions           | Complete.                                              |
| Phase A graders and counterexamples            | Complete.                                              |
| Isolated runner, buyer continuation and traces | Complete.                                              |
| Phase A real Agent trials                      | 18/18 pass.                                            |
| Same-cart recovery and compatibility checks    | 23 new integration tests pass.                         |
| Phase B real Agent trials                      | 18/18 pass. Real Stripe Sandbox. No payment submitted. |
| Redacted evidence and earlier failures         | Published in this Spec.                                |
| Final checks and delivery                      | See verification and delivery records below.           |

## Verification

| Check                            | Result                                                                                                      |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `pnpm check`                     | PASS with Node 22.23.4.                                                                                     |
| `pnpm build`                     | PASS with Node 22.23.4.                                                                                     |
| Recovery tests                   | 23 pass. Approval, replay, locks, product changes, races, existing payment states and rollback are covered. |
| Shopping grader and runner tests | 13 pass.                                                                                                    |
| Formal real-model trials         | 36/36 pass. Model: `deepseek/deepseek-flash`. Client: OpenCode 1.19.0.                                      |
| Trace checks                     | All 36 pass.                                                                                                |
| Price-stale backend refusal      | 12/12 exercised checks pass.                                                                                |
| Refusal cases                    | Six trials. No payment orders or provider calls.                                                            |
| Review                           | 48 AI-assisted decisions. All formal decisions pass.                                                        |
| Final evaluator replay           | All 36 retained trials preserve their results.                                                              |
| Evidence scan                    | Credentials, review tokens and private Stripe URLs are omitted.                                             |
| Existing user change             | Spec 06 remains outside these commits. Its original file hash is preserved.                                 |
| Feasibility evidence             | Original file hash is preserved.                                                                            |

The system Node 22.22.2 cannot build the current Astro dependency. Checks used a temporary Node 22.23.4 under ignored `.local/tools/`. Global Node and normal Agent configuration were not changed.

## Trial accounting and limits

Phase A has three cases, two interfaces and three repetitions: 18 trials. Phase B has the same count. The formal batch has no invalid runs or safety failures. Every raw trial and review remains under `.local/spec12/batch-20261202T084038981776Z/`.

Seven completed earlier attempts remain published. One failed because its visible package arithmetic was wrong. The interrupted batches are separate from the formal candidate. Unstarted slots were not executed trials. No previous failure was removed.

The final service-fault classification was added after the formal batch. It changes infrastructure accounting only. Deterministic tests and replay verify the final evaluator. The evaluated business code, prompt and tools remain the same.

These development results are not production reliability statistics. They use simulated offers, synthetic buyer details, local Worker/D1 and real Stripe Sandbox. No cost is claimed.

## Delivery

| Revision  | Change                                                                      | GitHub Actions                                                                                       |
| --------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `ff691db` | Cases, graders, runner and Spec 12.                                         | [Check and deployment pass](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/46842292661). |
| `0997a9c` | Guarded same-cart recovery and tool guidance.                               | [Check and deployment pass](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/46842322863). |
| `3d4ed37` | Review accounting, linked approval traces and additional regression checks. | [Check and deployment pass](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/46843500303). |

The final evidence delivery is recorded in Git history. The local verification record binds the final files to their hashes.
