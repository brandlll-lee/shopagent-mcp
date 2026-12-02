# Evaluate an agent

An evaluation gives an Agent a task, records its calls, and compares observed results with explicit checks. Code tests run in CI. Model trials run separately with an isolated client.

## Product extraction

The 2026-11-28 run used the official DeepSeek API model `deepseek-flash`. It processed 100 Open Beauty Facts records: 60 development and 40 holdout. References were frozen before candidate scoring. The review method was user-authorized AI-assisted review, not independent human review.

| Measure                       | Development | Holdout | Combined |
| ----------------------------- | ----------- | ------- | -------- |
| Package match                 | 59/60       | 39/40   | 98/100   |
| Exact six-field match         | 40/60       | 26/40   | 66/100   |
| Original parser package match | 54/60       | 39/40   | 93/100   |

A package match checks size, unit, and package count. The strict record score requires all six fields to match. It rejects different phrases even when their meaning is similar. The package result improved on development records; the holdout package result stayed unchanged. Publication edits do not increase model scores.

Read the [recorded scores](../specs/10-product-extraction/evidence/extraction.json), [reference freeze](../specs/10-product-extraction/evidence/reference-freeze.json), and [run status](../specs/10-product-extraction/status.md). These files identify the denominator and method.

## Shopping tasks

The Spec10 regression used isolated OpenCode with `deepseek/deepseek-flash`. Two fixed tasks ran once through MCP and once through CLI. All four executions passed. These four executions check specific regressions. They do not measure general production reliability or retest payment.

Read the [shopping evidence](../specs/10-product-extraction/evidence/shopping.json) and [attempt inventory](../specs/10-product-extraction/evidence/attempts.json). Earlier infrastructure failures remain separate from accepted runs.

## Documentation tasks

On 2026-11-28, isolated OpenCode 1.19.0 used `openai/gpt-6.1-sol` through the configured provider. Two fixed tasks ran once through MCP and once through CLI. The tasks check constrained product search and product-extraction evidence. All four recorded executions passed the corrected scorer.

The initial score was 2/4. Two correct answers failed because the scorer required one specific guide URL. They had read and cited the published score source. The corrected scorer checks that source, exact facts, recorded calls, and response hashes. Rescoring used the same executions. It did not rerun the model. The original scores remain in the [execution evidence](../specs/11-website-and-documentation/evidence/documentation-evals.json).

The [attempt inventory](../specs/11-website-and-documentation/evidence/attempts.json) retains earlier provider, transport, and unavailable-source failures. These four tasks do not measure general reliability. They do not execute payment. The client configuration remained unchanged.

## Run the checks

```sh
pnpm check
pnpm eval:cli
pnpm eval:extraction
SHOPAGENT_EVAL_CLIENT=opencode SHOPAGENT_EVAL_MODEL=openai/gpt-6.1-sol pnpm eval:site
```

Model trials require a configured provider and can incur provider charges. Follow [evaluation setup](../evals/README.md). Keep private credentials and raw traces local.

Development tasks help locate failures and change a design. Holdout tasks check the fixed design without tuning it to those tasks. Invalid infrastructure runs are counted separately from task failures. A model's final statement cannot prove that the database changed.

## Shopping accuracy and price approval

Run `pnpm catalog:prepare` before `pnpm eval:shopping`. Set `SHOPAGENT_EVAL_CLIENT=opencode` and `SHOPAGENT_EVAL_MODEL` to an existing supported model. Use `--phase cart` or `--phase payment` to select a phase. The default runs six cases, both interfaces, three repetitions: 36 trial slots. Keep local ports 8787 and 8788 free. Phase B requires configured Stripe Sandbox credentials. No payment is submitted.

Each trial creates its own D1 directory under `.local/spec12/`. The Agent uses real MCP or CLI tools. The runner checks actual carts, quotes, checkout snapshots, approval order and payment orders. Each price change commits before the first payment request reaches the Worker.

The runner prints a review path and waits. Read the adjacent `summary-request.json` or `final-request.json`. Write the requested review file with `run_id`, `source`, `reviewer`, `method` (`human` or `ai_assisted`), `pass` (boolean), and `reason`. Bind `source` to that request filename. Mark AI-assisted review explicitly. A new checkout alone does not grant approval. The summary must pass before the fixed buyer decision can run. Keep review files private.

Inspect `report.json`, each `result.json`, traces, calls, ordered events and database observations. Review wait time is separate from execution time. Invalid attempts remain recorded. Failed Agent trials remain failures. Publish redacted evidence only. See [Spec 12](../specs/12-price-change-evaluation/spec.md) and its [status](../specs/12-price-change-evaluation/status.md).
