# Spec09 Verification Evidence

## Deterministic checks

`pnpm check` passed 93 TypeScript tests, 61 Python tests, four operator/reader tests, 18 CLI/bridge tests, and an isolated package installation with a real HTTP request. `pnpm build` passed. The CLI package has no runtime dependencies.

The first CLI test failed before implementation because the executable was absent. A later response-stream regression failed because network interruption was classified as invalid JSON; the fixed boundary reports uncertain completion. Both failures are recorded in the session and summarized in the status.

## Real Agent acceptance

The [paired results](./evidence/paired-results.json) are currently incomplete. Three trials passed. The fourth attempted trial was invalid because the existing model channel had insufficient quota; twenty planned trials remain unexecuted. The report therefore contains twenty-one invalid/unexecuted slots. This is not 24 passing trials.

The [candidate](./evidence/candidate.json) pins source, task, grader and interface instructions. The [attempt inventory](./evidence/attempts.json) includes the initial invalid context pilot and the successful independent CLI lost-response pilot. The pilot is separate from the paired acceptance set.

Only known existing regression tasks are used. These results are not a blind benchmark or a production reliability estimate. Raw transcripts and private test links stay in ignored `.local/spec09`.
