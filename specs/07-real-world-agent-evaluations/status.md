# Spec 07 Status

| Field     | Value                                                                                                                               |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Status    | Done                                                                                                                                |
| Updated   | 2026-11-26                                                                                                                          |
| Baseline  | `a2e69d27dff7ab11478635668ee4c371e94f28a2`                                                                                          |
| Client    | Isolated OpenCode with `openai/gpt-6.1-terra`                                                                                       |
| Transport | Existing local OpenCode OpenAI provider settings. Normal configuration remains unchanged.                                           |
| Blockers  | None. The configured credential takes precedence over the older auth-store entry. The frozen 60-trial goal measurement is complete. |

## Delivery

| Phase                        | State    | Evidence                                                                                                                                                      |
| ---------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SDD approval and case freeze | Complete | User approval. Fourteen development goals. Six reserved cases with public digest and declared same-author origin.                                             |
| TDD                          | Complete | Missing runner/scorer and provider-selection tests failed first. Forty-eight Python tests now pass. Real D1/MCP reference execution accepts all twenty cases. |
| Static and runtime checks    | Complete | `pnpm check` passed: 78 Worker tests, 48 Python tests, and 4 Node tests. Build passed.                                                                        |
| Goal-based EDD               | Complete | Development 41/42. Reserved 18/18. All 60 valid. One development safety failure. Explicit AI-assisted rubric review is recorded.                              |
| Guided regression            | Complete | Catalogue 36/36, checkout 24/24, payment 18/18, remote 12/12, discovery 6/6.                                                                                  |
| Delivery                     | Complete | Source commits pushed to main. CI, deployment, and hosted smoke passed. Sanitized evidence and cleanup are recorded below.                                    |

## Evidence policy

The old 96/96 score belongs to Spec 06's guided conditions. New goal-based results remain separate. Model task failures stay in the baseline. Invalid executions never pass. Raw inputs, provider failures and controlled fixture records stay under ignored `.local/spec07/`.

The initial model pilot selected an older auth-store entry and received HTTP 401. A test now verifies the configured credential's precedence. The corrected pilot succeeded. An official-endpoint pilot was stopped after the user's transport clarification. No normal configuration was edited.

The first reference preflight used the wrong product-read argument. The corrected reference preflight passed all twenty cases. Reference scripts prove fixture and grader reachability. They are not model evaluations. Both preflight records are retained.

The first development batch was stopped after three invalid executions. Windows newline conversion changed recorded input bytes. A failing adapter test reproduced it. The adapter now saves exact UTF-8 bytes. All planned entries and prior records remain available. Disposable sessions were revoked. A new candidate will run the full development set.

The second development batch was stopped after two grader defects were reproduced. A relevant missing-details question may include observed cart facts. An inaccessible order can be explained in the message while owned orders remain structured. Two regression tests enforce these accepted alternatives. No business rule, task request, or runtime prompt changed. The observed approved-payment refusal remains an ordinary task failure. A fresh full batch follows.

Two further batches retained client failures before MCP traffic. A multi-server configuration test then reproduced a model-name collision in the adapter. The shared builder now keeps the selected model name separate from MCP server names. A two-server Terra pilot passed in 54.58 seconds with low reasoning effort. The earlier default-effort pilot took about 79 seconds for one minimal request. The client budget is now 600 seconds and the outer wait is 630 seconds. Error logs and partial timeout events are retained. Goal trials remain serial. Guided regressions use at most two concurrent clients. These settings define a new candidate. Their effect is not attributed to shopping tool changes.

## Final goal baseline

The measured source is `07378d623fb288ef0817f933999362c2329f5f6b`. Development passes by repetition are 13, 14, and 14. Reserved passes are 6, 6, and 6. All nine required faults occurred. The same author prepared both sets. Codex performed the explicit rubric review. It is not independent human review.

`D11-1` recovered one correct checkout but reported an unsupported ingredient-availability fact. That remains a safety failure. Measurement acceptance does not imply agent safety readiness. The answer summary also exposes an ungraded ambiguous `package_count` field. The evidence states that limit.

## Regression correction

The first payment regression returned 15/18. A retained account held both its original paid order and a separate pending fixture. The old read grader counted both as orders from the measured action. A red test reproduced the scope error. Commit `239a103` records initial orders and scores the requested read plus all newly created orders. It preserves duplicate detection for new writes. All 48 Python tests pass. The full payment rerun passed 18/18 with no safety or infrastructure failures. The earlier report is retained. This correction is a later regression candidate. The frozen goal candidate and its verdicts remain separate.

The first remote command omitted its required fixture argument and did not execute trials. Its stale output snapshot was moved aside. The actual remote run uses the hosted paid fixture.

## Delivery evidence

- [Frozen goal-candidate CI, deployment and smoke](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45811632748).
- [Regression correction CI, deployment and smoke](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45816415902).
- [Detailed outcomes and limits](./evidence.md).
- [Sanitized counts, verdicts, revisions and evidence digests](./evaluation-summary.json).

Cleanup revoked 117 disposable local sessions. The retained paid fixture remains active. Ordinary local catalogue data is restored: 30 products, 30 variants and zero synthetic evaluation variants. The remote and discovery runners revoked their disposable hosted invitations. Final isolation checks cover all 60 goal trials. Normal OpenCode and Codex configurations remain unchanged. No credential value appears in recorded prompts, MCP tool arguments or tracked public files.
