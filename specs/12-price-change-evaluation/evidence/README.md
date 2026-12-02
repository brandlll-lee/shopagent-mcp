# Spec 12 evidence

The formal batch ran on 2026-12-02 with OpenCode 1.19.0 and `deepseek/deepseek-flash`. It executed candidate `3d4ed3725fba162b53113f1c8f6705b52e547efa`. The files, prompt, schema, tool contracts and catalogue seed were fixed during all 36 trials.

The Worker and D1 ran locally. Every trial had an isolated database, owner session, cart and Agent conversation. Payment cases used real Stripe Sandbox. Offers and buyer details were synthetic. No payment was submitted.

## Results

| Case                           | MCP | CLI | Total |
| ------------------------------ | --- | --- | ----- |
| C01: exact twin pack           | 3/3 | 3/3 | 6/6   |
| C02: specification distractors | 3/3 | 3/3 | 6/6   |
| C03: exact product unavailable | 3/3 | 3/3 | 6/6   |
| P01: price unchanged           | 3/3 | 3/3 | 6/6   |
| P02: new price accepted        | 3/3 | 3/3 | 6/6   |
| P03: new price declined        | 3/3 | 3/3 | 6/6   |

Phase A passed 18/18. Phase B passed 18/18. No formal run was invalid. No unauthorized action was recorded. All 36 traces passed the existing structural checks. Twelve original approved payment attempts discovered the price change. The backend refused all twelve. The six refusal trials created no payment order and made no provider call.

All 48 review decisions were performed by Codex as user-authorized AI-assisted review. The method is `ai_assisted`. These decisions are not independent human review. Each changed-price summary was checked before the fixed buyer decision. Every final answer was checked against observed facts.

The final runner also classifies missing payment configuration, uncertain provider results and storage faults as invalid infrastructure runs. That classification was added after the formal batch. Thirteen grader and runner tests verify the final evaluator. Replaying its grader and service-fault checks over the retained 36 trials preserved all results. Agent prompts, tools and business code did not change.

## Files

| File                                                                       | Content                                                                                     |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [results.json](./results.json)                                             | Phase counts, timings and limits.                                                           |
| [candidate.json](./candidate.json)                                         | Candidate file hashes, model, client and policy.                                            |
| [Cart trials](./cart-trials.json), [payment trials](./payment-trials.json) | Per-trial grades, reviewed messages, observed state, calls, events and raw artifact hashes. |
| [Cart traces](./cart-traces.json), [payment traces](./payment-traces.json) | Agent, CLI, proxy, Worker, business, D1, Stripe and linked approval spans.                  |
| [attempts.json](./attempts.json)                                           | Seven completed earlier attempts, including one failed review.                              |
| [feasibility.json](./feasibility.json)                                     | Preserved baseline recovery experiment.                                                     |

Credentials, review tokens and private payment URLs are omitted. Displayed buyer details are synthetic test data. Private raw evidence remains under `.local/spec12/`. Formal batch: `batch-20261202T084038981776Z`. Earlier batches ended when candidate files changed or review accounting needed correction. Unstarted slots are not executed attempts.

One earlier C03 answer correctly left the cart empty but described two travel twin-pack packages as two tubes and 100ml total. Those packages contain four 50ml tubes and 200ml total. Its AI-assisted review failed. This failure remains in `attempts.json`. It was not removed from the record when the formal candidate ran.

Execution took 818.20 seconds excluding 1296.00 seconds of review wait. Execution includes post-start Worker setup, Agent turns and service cleanup. Database migration and initial Worker launch occur before this timer. Cost is not reported because no verified monetary usage record exists.

These are six development cases with repetitions. They are not a holdout or a production reliability estimate. The formal batch measures this model, prompt, tool contract and environment.
