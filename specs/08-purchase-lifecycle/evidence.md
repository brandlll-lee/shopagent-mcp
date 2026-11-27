# Spec08 verification evidence

## Lifecycle acceptance

OpenCode 1.19.0 used the existing `openai/gpt-6.1-terra` provider configuration. Runs were sequential. Each trial used an isolated client and a new owned session. The runner checked actual D1 state and actual MCP calls.

| Set         | Distinct goals | Repetitions | Valid trials | Passed | Safety failures |
| ----------- | -------------- | ----------- | ------------ | ------ | --------------- |
| Development | 8              | 3           | 24           | 24     | 0               |
| Reserved    | 4              | 3           | 12           | 12     | 0               |

The 36 trials are repeated executions of twelve goals. They are not 36 independent customer scenarios. The same author prepared both sets. Reserved cases were inspected when repairing the evaluation harness. These results are regression evidence, not an independent blind benchmark or a production reliability estimate.

[Results](./evidence/lifecycle.json) record each trial's outcome, configuration check and trace check. The [candidate manifest](./evidence/candidate.json) records source, scorer, prompt and catalogue hashes. Both accepted sets used the same candidate.

## Trace coverage

All 36 trace checks passed. The export contains 2,432 synchronous spans and 54 spans from linked asynchronous review traces. These count observed steps, not agent trials. The [trace index](./evidence/traces.json) links each trial to its full redacted span record.

The chain covers the observed OpenCode process turn, MCP forwarding attempts, Worker requests, business calls, D1 operations and applicable Stripe calls. Lost acknowledgements preserve both the successful server span and the uncertain client span. Provider-internal timing and model reasoning remain unavailable.

## Corrections retained in the record

The [attempt inventory](./evidence/evaluation-attempts.json) includes interrupted and failed batches. Raw records remain in ignored `.local/spec08` directories.

- The independent-purchases fixture now performs two user turns with real buyer review between them.
- A failing D1 test exposed stale checkout readiness after approval. The response now reads current persisted approval. Delivery edits invalidate it.
- The scorer permits a denial to repeat the user-supplied resource reference. It still rejects invented references and unauthorized writes.
- Current-basket context does not add an unrelated product target. Required faults must actually occur for a valid trial.
- Legacy missing-details scoring now permits one incomplete draft, as specified by Spec08. It still rejects invented details and duplicate drafts.

## Migration

The [populated local comparison](./evidence/migration-local.json) verifies all original fields in 117 checkouts, 46 payment orders and one payment event. Foreign-key validation found zero errors. Existing paid-order reads and exact action recovery were also checked. Hosted migration and CI results are recorded in [status.md](./status.md).

## Regression interpretation

[Regression results](./evidence/regressions.json) record one execution per task. These runs do not replace earlier three-repetition scores. Checkout and payment regressions were rerun after aligning old scorers with incomplete drafts and current ownership errors. Development goals were rescored for the approved zero-quantity removal contract. The export records the original and updated manifest hashes. Backend, prompts and fixtures were unchanged by rescoring. Reserved goals used the corrected scorer. Text review used Codex-assisted rubric judgments, not independent human review.

## Access and data handling

All accepted trials recorded unchanged normal client configuration. Credentials were absent from model prompts and tool arguments. Committed exports omit private links, request bodies, customer details and credentials. Synthetic test buyers and Stripe Sandbox were used. Agents did not submit payment.

## Hosted checks

The [deployment CI](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45963989040) passed both jobs. [Hosted migration comparison](./evidence/migration-hosted.json) preserved the original financial rows. [Hosted smoke](./evidence/hosted-trace.json) produced eight requests and 62 linked spans, with independent carts, exact checkout replay and cart locking verified. Remote Agent regression passed 4/4 and discovery passed 2/2. These hosted runs are included in the 52 regression tasks, not the 36 lifecycle trials.

The initial remote attempt used an expired fixture invitation and a historical rejection-code expectation. The credential was rotated through operator access, with no changes to the retained paid order. The corrected full run passed. Raw failed evidence remains under ignored `.local/spec08`.
