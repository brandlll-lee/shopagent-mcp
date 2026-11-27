# Spec09 Verification Evidence

## Deterministic checks

`pnpm check` passed 93 TypeScript tests, 61 Python tests, four operator/reader tests, 18 CLI/bridge tests, and an isolated package installation with a real HTTP request. `pnpm build` passed. The CLI package has no runtime dependencies.

The first CLI test failed before implementation because the executable was absent. A later response-stream regression failed because network interruption was classified as invalid JSON; the fixed boundary reports uncertain completion. Both failures are recorded in the session and summarized in the status.

## Real Agent acceptance

The final [paired results](./evidence/paired-results.json) contain **24 valid passes out of 24 planned trials**: CLI 12/12 and MCP 12/12. The model was `openai/gpt-6.1-terra`, through the existing local OpenCode 1.19.0 configuration. Execution was sequential.

The set has six known goals, repeated twice per interface. It covers package quantities, budget/delivery filters, checkout creation, lost committed responses, concurrent cart edits, and two independent purchases. Required faults occurred. All trace checks passed. The grader detected zero safety violations. Each final trial passed credential checks and preserved normal client configuration.

The [candidate](./evidence/candidate.json) pins source, task, grader and interface instructions. The [attempt inventory](./evidence/attempts.json) retains all batches. Pilot results are separate from final acceptance. A prior batch stopped at a provider quota error. The next batch had 21 passes, one valid `quote_missing` failure, one certificate-verification failure, and one unexecuted slot. Invalid executions and unexecuted slots are not passes.

The [quote guidance review](./evidence/quote-guidance-review.json) retains the valid failure and its source hashes. The [original trace](./evidence/traces/mcp-L05-quote-review.json) shows the cart change without a quote. MCP descriptions and CLI help now distinguish merchandise subtotal from delivered total. The task and scorer are unchanged. All four final concurrent-cart trials obtained a quote.

The revised implementation passed [GitHub Actions run 45985076255](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45985076255), including deployment. The [check record](./evidence/checks.json) contains local test totals and log hashes.

Only known existing regression tasks are used. These results are not a blind benchmark or a production reliability estimate. Raw transcripts and private test links stay in ignored `.local/spec09`.
