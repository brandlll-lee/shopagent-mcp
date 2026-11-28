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

## Run the checks

```sh
pnpm check
pnpm eval:cli
pnpm eval:extraction
```

Model trials require a configured provider and can incur provider charges. Follow [evaluation setup](../evals/README.md). Keep private credentials and raw traces local.

Development tasks help locate failures and change a design. Holdout tasks check the fixed design without tuning it to those tasks. Invalid infrastructure runs are counted separately from task failures. A model's final statement cannot prove that the database changed.
