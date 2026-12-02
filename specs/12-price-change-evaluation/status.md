# Spec 12 status

| Field                   | Value                                                                                                                                  |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Status                  | In Progress                                                                                                                            |
| Updated                 | 2026-12-02                                                                                                                             |
| Implementation revision | Implementation is under verification. Baseline: `65e02c625df8e2b30322e218981e3384a9bb71af`.                                            |
| Blockers                | Formal real-model trials and reviewed evidence are pending. AI-assisted review is authorized. Stripe Sandbox configuration is present. |

## Current scope

The [requirements](./spec.md) and [design](./design.md) define Phase A cart accuracy and Phase B price-change approval. The user authorized implementation, real evaluations, and staged commits and pushes to main on 2026-12-02. The user also authorized AI-assisted review. Review records must distinguish that method from independent human review.

## Tasks

| Order | Task                                       | Completion condition                                                                                                                | Progress  |
| ----- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- | --------- |
| 1     | Define both phases in Spec 12.             | English requirements, design, status, and local links are consistent.                                                               | Complete. |
| 2     | Implement Phase A cases and graders.       | C01 to C03 and their positive and negative grader checks pass deterministic tests.                                                  | Pending.  |
| 3     | Implement isolated execution and evidence. | Real MCP and CLI use the same cases with isolated state and complete traces.                                                        | Pending.  |
| 4     | Execute Phase A.                           | All 18 planned trial slots have reviewed results. Invalid attempts receive corrected reruns. All original attempts remain recorded. | Pending.  |
| 5     | Implement Phase B checkout recovery.       | REQ-005 to REQ-007 and all relevant regressions pass deterministic tests.                                                           | Pending.  |
| 6     | Implement and execute Phase B.             | P01 to P03 produce 18 reviewed trial results with ordered approval evidence.                                                        | Pending.  |
| 7     | Publish measured results.                  | Required local checks, redacted evidence, and delivery records are complete.                                                        | Pending.  |

## Verification

The following baseline checks ran on 2026-12-02 before business implementation. They do not verify the proposed replacement behavior.

| Check                                                                                                                                    | Result                               | Evidence                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------- |
| `pnpm exec vitest run --config .local/reapproval-design/vitest.config.ts --reporter=default`                                             | PASS. Two deterministic experiments. | [Feasibility record](./evidence/feasibility.json). The raw probe is local and ignored by Git. |
| `pnpm exec vitest run tests/catalog-query.integration.test.ts tests/cart.integration.test.ts`                                            | PASS. Seven tests.                   | Local session output.                                                                         |
| `python -m unittest discover -s evals -p test_goal_scorer.py`                                                                            | PASS. Twelve tests.                  | Local session output.                                                                         |
| `pnpm exec vitest run tests/checkout.integration.test.ts tests/purchase-lifecycle.integration.test.ts tests/payment.integration.test.ts` | PASS. Nineteen tests.                | Local session output.                                                                         |
| English text, local links, heading hierarchy, requirement and acceptance references, case counts, and preserved evidence hashes          | PASS.                                | Local document validation on 2026-12-02.                                                      |
| New grader counterexamples and runner tests                                                                                              | NOT RUN.                             | Implementation pending.                                                                       |
| New replacement, approval, race, and rollback tests                                                                                      | NOT RUN.                             | Implementation pending.                                                                       |
| Phase A real Agent trials                                                                                                                | NOT RUN.                             | No success rate is claimed.                                                                   |
| Phase B real Agent trials                                                                                                                | NOT RUN.                             | No success rate is claimed.                                                                   |
| `pnpm check` for the planned implementation                                                                                              | NOT RUN.                             | This change contains documents only.                                                          |

The feasibility record shows that old approval is protected. It also shows that a stale draft keeps its cart locked. An attempted same-cart checkout returns `cart_locked`.

On 2026-12-02, `pnpm check` and `pnpm build` passed with local Node 22.23.4. The system Node 22.22.2 cannot build Astro. The temporary runtime stays under ignored `.local/tools/`. Twenty-one new checkout recovery tests pass. Ten new grader and runner tests pass.

One exploratory MCP C01 trial passed its AI-assisted review. Its batch stopped before formal execution because implementation files changed. Its raw evidence remains under `.local/spec12/batch-20261202T082624512821Z/`. It is not part of the formal 18-trial Phase A result.
