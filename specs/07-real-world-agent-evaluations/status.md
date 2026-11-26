# Spec 07 Status

| Field     | Value                                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------ |
| Status    | In progress                                                                                                              |
| Updated   | 2026-11-26                                                                                                               |
| Baseline  | `a2e69d27dff7ab11478635668ee4c371e94f28a2`                                                                               |
| Client    | Isolated OpenCode with `openai/gpt-6.1-terra`                                                                            |
| Transport | Existing local OpenCode OpenAI provider settings. Normal configuration remains unchanged.                                |
| Blockers  | None. The configured credential takes precedence over the older auth-store entry. The single-request model pilot passed. |

## Delivery

| Phase                        | State       | Evidence                                                                                                                                                     |
| ---------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SDD approval and case freeze | Complete    | User approval. Fourteen development goals. Six reserved cases with public digest and declared same-author origin.                                            |
| TDD                          | Complete    | Missing runner/scorer and provider-selection tests failed first. Forty-four Python tests now pass. Real D1/MCP reference execution accepts all twenty cases. |
| Static and runtime checks    | In progress | `pnpm check` passed. Build and release verification follow.                                                                                                  |
| Goal-based EDD               | Pending     | Forty-two development trials and eighteen reserved trials will use the frozen candidate.                                                                     |
| Guided regression            | Pending     | Shared client changed. All five existing suites must run.                                                                                                    |
| Delivery                     | Pending     | Commit, push, main CI, deployment, hosted smoke, and cleanup.                                                                                                |

## Evidence policy

The old 96/96 score belongs to Spec 06's guided conditions. New goal-based results remain separate. Model task failures stay in the baseline. Invalid executions never pass. Raw inputs, provider failures and controlled fixture records stay under ignored `.local/spec07/`.

The initial model pilot selected an older auth-store entry and received HTTP 401. A test now verifies the configured credential's precedence. The corrected pilot succeeded. An official-endpoint pilot was stopped after the user's transport clarification. No normal configuration was edited.

The first reference preflight used the wrong product-read argument. The corrected reference preflight passed all twenty cases. Reference scripts prove fixture and grader reachability. They are not model evaluations. Both preflight records are retained.

The first development batch was stopped after three invalid executions. Windows newline conversion changed recorded input bytes. A failing adapter test reproduced it. The adapter now saves exact UTF-8 bytes. All planned entries and prior records remain available. Disposable sessions were revoked. A new candidate will run the full development set.

The second development batch was stopped after two grader defects were reproduced. A relevant missing-details question may include observed cart facts. An inaccessible order can be explained in the message while owned orders remain structured. Two regression tests enforce these accepted alternatives. No business rule, task request, or runtime prompt changed. The observed approved-payment refusal remains an ordinary task failure. A fresh full batch follows.

Two further batches retained client failures before MCP traffic. A multi-server configuration test then reproduced a model-name collision in the adapter. The shared builder now keeps the selected model name separate from MCP server names. A two-server Terra pilot passed in 54.58 seconds with low reasoning effort. The earlier default-effort pilot took about 79 seconds for one minimal request. The client budget is now 600 seconds and the outer wait is 630 seconds. Error logs and partial timeout events are retained. Goal trials remain serial. Guided regressions use at most two concurrent clients. These settings define a new candidate. Their effect is not attributed to shopping tool changes.
