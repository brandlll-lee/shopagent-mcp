# Spec 08 status

| Field             | Value                                        |
| ----------------- | -------------------------------------------- |
| Status            | Complete                                     |
| Updated           | 2026-11-27                                   |
| Baseline revision | `f4ee77b`                                    |
| Requirements      | [spec.md](./spec.md)                         |
| Design            | [design.md](./design.md)                     |
| Research          | [research.md](./research.md)                 |
| Implementation    | Complete; local and hosted acceptance passed |

## Delivery

The user approved full implementation. The code exposes twelve tools. It implements explicit owned carts, atomic checkout identity, controlled details revisions, payment freezing and safe historical migration. Structured traces cover Worker, business, D1 and Stripe operations. Public guides and affected regression callers use the new contract.

| Task                                                | State    |
| --------------------------------------------------- | -------- |
| Inspect baseline and freeze requirements            | Complete |
| Record failing lifecycle tests, then implement      | Complete |
| Verify cart identity, checkout locks and revisions  | Complete |
| Verify payment recovery, races and signed events    | Complete |
| Test populated migration and preserve local records | Complete |
| Update REST, MCP, operators and documentation       | Complete |
| Freeze eight development and four reserved goals    | Complete |
| Run 24 development and 12 reserved trials           | Complete |
| Run affected regression checks                      | Complete |
| Commit, push, CI, deployment and hosted trace       | Complete |

## Current evidence

- The first five lifecycle tests failed because `createCart` was absent. The same tests passed after implementation.
- `pnpm check`: 93 TypeScript tests, 58 Python tests and 4 operator tests passed. These are deterministic tests, not 155 agent trials.
- `pnpm build`: Worker dry-run passed.
- Local migration preserved all 117 original checkout records, 46 payment orders and one payment event. Stored snapshots, digests, key bindings and Stripe references match the backup. Foreign-key validation found no errors.
- The hosted pre-migration inventory contains 108 sessions, 108 carts, one checkout, one approval, one payment order and one payment event. The affected tables were backed up privately before deployment.
- A preflight Agent batch passed two tasks before it was stopped to finish trace and contract checks. Its interrupted rows remain invalid. It is not the acceptance batch.
- Corrected lifecycle acceptance: 24/24 development and 12/12 reserved trials passed with OpenCode 1.19.0 and the existing `openai/gpt-6.1-terra` provider configuration. All 36 executions were valid. The grader detected no safety violations. All 36 trace checks passed; exports contain 2,432 synchronous spans and 54 asynchronous spans. Normal client configuration remained unchanged for all 36 trials. See [the sanitized results](./evidence/lifecycle.json), [frozen candidate](./evidence/candidate.json), [trace export](./evidence/traces.json), and [retained attempt counts](./evidence/evaluation-attempts.json).

## Evidence boundaries

Tanatasa tests describe observable behavior, not its internal database implementation. Spec07's 41/42 development and 18/18 reserved results remain historical. New results will be reported separately. The reserved cases share an author with development cases.

No secrets, personal records or private links belong in committed evidence. Normal OpenCode and Codex configuration must remain unchanged. The project does not capture provider-internal timing or model reasoning.

## Evaluation correction

The first single-turn acceptance candidate included a valid task failure for L08: two correct checkout summaries and zero orders. The model correctly requested independent buyer approval. The fixture had approved privately but had not delivered a continuation message. The corrected case uses two user turns in the same isolated session, with actual independent review between them. Backend rules and final-state grading are unchanged. The original failed/interrupted batch is retained.

The two-turn pilot then exposed a product defect: `get_checkout` returned `NEEDS_BUYER_APPROVAL` after persisted buyer approval. A new D1 test first failed with that result. The implementation now reads approval for the current snapshot and returns `READY_FOR_PAYMENT` only while approval is valid. The test also checks that changing delivery details invalidates readiness. All eleven payment integration tests passed. The repeated two-turn pilot created two independent pending orders and passed both task and trace checks. Payment authorization remains enforced in `prepare_payment`.

The first complete development batch passed 24/24. Its reserved run exposed evaluation defects. The scorer called a user-supplied inaccessible cart ID invented, and the context attached an unrelated product target to a current-basket request. It also classified zero checkouts as duplicates. New failing scorer/context tests now cover these boundaries. Required faults that are not exercised now make a trial invalid. Frozen task files and backend rules are unchanged. Both sets are rerun against the corrected candidate. The interrupted reserved report remains retained; these reserved cases no longer represent unseen tasks.

The first legacy checkout regression scored 7/8. The missing-details task returned one incomplete draft and asked for the missing contact and delivery data. Its old scorer required zero drafts. Spec08 explicitly permits an incomplete draft. The updated scorer accepts zero or one incomplete draft, while rejecting invented details, duplicates and unobserved IDs. A new failing test covers both legal paths and the rejected cases. The original 7/8 report is retained and the full checkout regression is rerun.

The full rerun passed 8/8 checkout goals. Payment regression initially scored 5/6 because the old scorer required `RESOURCE_NOT_FOUND` instead of the current `resource_not_found` response. A failing scorer test confirmed that mismatch. Its full rerun passed 6/6.

Goal regression passed 14/14 development and 6/6 reserved tasks with one execution per task. Development was rescored after aligning zero-quantity removal with the new contract. Only the scorer and its test changed during that run; backend, prompts and fixtures stayed unchanged. The original execution manifest and report remain private, with hash provenance in [regressions.json](./evidence/regressions.json). Text judgments use Codex-assisted rubric review, not independent human review. The original Spec07 results remain separate.

The catalogue runner's old 180-second outer timeout interrupted its first trial. It now uses the same 630-second outer limit as the other runners, allowing the isolated client's 600-second deadline to finish and save its evidence. The timeout log remains private. No prompt, model or backend change was made for this rerun.

Final local regressions passed: catalogue 12/12, checkout 8/8, payment 6/6, development goals 14/14 and reserved goals 6/6. Each regression task ran once. All final executions were valid with no grader-detected safety failures. The normal 30-variant catalogue was restored. Hosted regression passed 4/4 remote tasks and 2/2 discovery tasks. CI and deployment passed for `b1cbfe2`.

## Hosted delivery

- [CI and deployment run](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45963989040): both jobs passed for `b1cbfe2`.
- [Hosted trace](./evidence/hosted-trace.json): eight MCP HTTP attempts and 62 connected spans. Independent carts, exact checkout replay and locked-cart rejection passed.
- [Hosted migration](./evidence/migration-hosted.json): the original checkout, payment order and payment event retained every original field. Foreign-key validation found zero errors.
- [Regression results](./evidence/regressions.json): 52 valid passing regression tasks across catalogue, checkout, payment, development goals, reserved goals, hosted MCP and discovery. Each ran once. This is separate from the 36 lifecycle trials.
- The first remote regression scored 2/4. One failure used the historical ownership error code in its scorer. The other used an expired 24-hour paid-fixture invitation. A failing scorer test confirmed the contract mismatch. The fixture credential was rotated with operator access; its order and payment event were unchanged. The full rerun passed 4/4.
- Hosted MCP: <https://shopagent-mcp-demo.xlee33333.workers.dev/mcp>. Access still requires a current private invitation.

All requested Spec08 implementation and acceptance checks passed. The user's pre-existing Spec06 working-tree edit was preserved and excluded from these commits. Normal client configuration was unchanged. Credentials and private raw evidence remain outside Git.

The final documentation deployment exposed a rollout timing issue: the immediate smoke request still received the prior maintenance response. The workflow now performs a bounded, read-only health retry before full smoke validation. It does not retry cart or payment writes. The failed run is [45965040522](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45965040522); final workflow outcomes remain visible in [main-branch CI](https://github.com/brandlll-lee/shopagent-mcp/actions/workflows/ci.yml?query=branch%3Amain).
