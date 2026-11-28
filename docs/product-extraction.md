# Extract and review product data

Use Node.js 22.23.4, pnpm 10.20.0, and Python 3.11 or later.

## Prepare the source

The checked-in `data/extraction-source.json` contains 100 public Open Beauty Facts records. It retains the previous 30 barcodes. The fixed split contains 60 development records and 40 holdout records. Matching normalized brand and product names stay in one split.

To rebuild this snapshot, put the recorded Open Beauty Facts export at `.local/beauty.csv.gz`. Run `pnpm catalog:source`. A different export changes the source digest and requires new reviews and evaluations.

## Run extraction

Set `DEEPSEEK_API_KEY` in your local process environment. Alternatively, the runner reads the existing DeepSeek key from the local OpenCode credential file. It does not change that file. Do not put credentials in a prompt, a command argument, or Git.

Run `pnpm catalog:extract development`. The runner calls `https://api.deepseek.com/chat/completions` with `deepseek-flash`. It sends public source fields, the output schema, and the extraction rules. It does not send reference labels.

Each response goes through Zod and evidence checks. A content error produces field-level feedback. The model can correct its answer twice. A transport error stops the run. Completed records remain on disk. Repeat the command to resume the same source, prompt, schema, validator, and model settings.

The runner stores attempts under `.local/spec10/<run-id>/`. Each record includes timings, token counts, the model identifier, field evidence, and source and candidate hashes. These files remain local.

## Review and publish

Run `pnpm catalog:review reference`. Open `.local/spec10/reference-review.html`. Fill the reference fields from the source before you inspect model candidates. Export the result to `.local/spec10/reference-review.json`.

Record the reviewer and review method. `human` means a person reviewed the record. `ai_assisted` means an AI helped perform the review. This release uses user-authorized AI-assisted review. It is not independent human ground truth.

Run `pnpm catalog:review freeze` before evaluation. After development work, run `pnpm catalog:extract holdout` with the frozen extraction rules. Run `pnpm eval:extraction` to compare both splits. The scorer checks `.local/spec10/reference-freeze.json`. It loads the original parser from Git commit `e3a8420`.

Run `pnpm catalog:review publication`. Open `.local/spec10/publication-review.html`. Compare each candidate with its source. Correct unsupported values. Export to `.local/spec10/publication-review.json`.

Run `pnpm db:migrate`, then `pnpm catalog:publish`. Publication requires 100 approved decisions with matching source and candidate hashes. The script publishes one transaction and writes `data/catalog-release.json`. Existing prices, stock, delivery conditions, and stored order snapshots remain unchanged.

Run `pnpm catalog:release` to apply the checked-in reviewed release locally. CI runs `pnpm catalog:release --remote` against the hosted demo after its schema migration.

## Field contract

A package contains `size: {value, unit}` and `pack_quantity`. The server computes `total_quantity`. For two packs of 50 sheets, size is 50 pieces, pack quantity is 2, and total quantity is 100 pieces. Cart quantity counts purchases of this whole sales package.

Unknown or incompatible measurements remain null. Bare ounces remain unknown. An explicit metric measurement can identify a package in a dual-unit label. The model can read a multipack description from the product title.

The candidate also contains category, purpose, source ingredient text, explicit variant attributes, claims, and verbatim evidence. Claims preserve source labels. They do not establish product safety or efficacy. Ingredient text remains unchanged, including source errors.

## Read the evaluation

Exact-record correctness requires all six scored fields to match. String comparison ignores case and surrounding whitespace. Array order does not affect the score. A different phrase still fails exact matching, even when a reviewer finds the meaning equivalent.

For each field, precision is `correct_known / predicted_known`. Correct known coverage is `correct_known / reference_known`. Unknown accuracy is `correct_unknown / reference_unknown`. A zero denominator means the metric does not apply. Failed and missing model runs stay in the record denominator.

The original and corrected parsers only compete on package extraction. Their unsupported ingredient, category, attribute, and claim fields are not scored as correct. The report separates first output from final output after correction. Review edits do not increase the model's score.

See [Spec 10 status](../specs/10-product-extraction/status.md) for the measured results and limits.

## 中文操作说明

运行 `pnpm catalog:extract development`，模型会读取公开原文并提取标准字段。程序校验格式、数值和原文引用。校验失败时，最多允许模型纠正两次。网络失败会停止，已完成的商品可以续跑。

参考答案与发布审核分开。先运行 `pnpm catalog:review reference`，只看原文填写并冻结参考答案。再运行保留集和评分。之后运行 `pnpm catalog:review publication`，检查模型候选，修正错误并导出审核结果。

审核记录明确区分真人审核和 AI 辅助审核。本次由用户授权 AI 协助逐条审核，不能称为独立真人金标准。

`pnpm catalog:publish` 校验全部 100 条决定后写入本地 D1。`pnpm catalog:release` 可重放已提交的审核版本。现有价格、库存、配送条件和订单快照保持不变。新商品使用模拟报价。

完整匹配分数比较六个字段。文字较长、同义表达或遗漏信息都可能导致不匹配。因此，完整匹配分数不等于人工判断的语义准确率。人工修正后的数据不会算成模型原本答对。
