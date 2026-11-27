# Spec09 Verification Evidence

## Deterministic checks

`pnpm check` passed 93 TypeScript tests, 61 Python tests, four operator/reader tests, 18 CLI/bridge tests, and an isolated package installation with a real HTTP request. `pnpm build` passed. The CLI package has no runtime dependencies.

The first CLI test failed before implementation because the executable was absent. A later response-stream regression failed because network interruption was classified as invalid JSON; the fixed boundary reports uncertain completion. Both failures are recorded in the session and summarized in the status.

## Real Agent acceptance

The [paired results](./evidence/paired-results.json) record the completed attempts from the prior candidate: 21 passes, one valid failure, one invalid model execution, and one unexecuted slot. The two latter slots are counted as invalid. The valid failure is `quote_missing`; the model channel error is certificate verification. A revised full batch is running. These results do not satisfy the 24-pass acceptance gate.

The [candidate](./evidence/candidate.json) pins source, task, grader and interface instructions. The [attempt inventory](./evidence/attempts.json) includes the initial invalid context pilot and the successful independent CLI lost-response pilot. The pilot is separate from the paired acceptance set.

The [quote guidance review](./evidence/quote-guidance-review.json) retains the valid failure. The Agent used the server's merchandise subtotal without reading the delivered quote. MCP descriptions and CLI help now explain that distinction. The task and scorer are unchanged.

Only known existing regression tasks are used. These results are not a blind benchmark or a production reliability estimate. Raw transcripts and private test links stay in ignored `.local/spec09`.
