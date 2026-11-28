# 评测 Agent

评测给 Agent 一个任务，记录真实调用，再按明确规则判定结果。代码测试在 CI 中运行。真实模型评测单独运行。

## 商品提取

2026-11-28 使用官方 DeepSeek API 的 `deepseek-flash`。共 100 条记录，开发集 60 条，保留集 40 条。评分前已冻结参考答案。审核方式为用户授权的 AI 辅助审核，不是独立真人审核。

| 指标             | 开发集 | 保留集 | 合计   |
| ---------------- | ------ | ------ | ------ |
| 包装匹配         | 59/60  | 39/40  | 98/100 |
| 六字段严格匹配   | 40/60  | 26/40  | 66/100 |
| 原解析器包装匹配 | 54/60  | 39/40  | 93/100 |

包装分数检查大小、单位与包装件数。严格分数要求六项全部一致，不接受不同措辞。包装改善来自开发集，保留集包装分数未提高。人工或 AI 审核后的修改不计入模型成绩。

查看[评分证据](../../specs/10-product-extraction/evidence/extraction.json)、[冻结记录](../../specs/10-product-extraction/evidence/reference-freeze.json)与[状态说明](../../specs/10-product-extraction/status.md)。

## 购物回归

Spec10 使用隔离 OpenCode 与 `deepseek/deepseek-flash`。两道固定任务分别通过 MCP 和 CLI 各执行一次。最终 4/4 通过。这只验证特定回归，不代表生产可靠性，也未重测付款。

查看[购物记录](../../specs/10-product-extraction/evidence/shopping.json)和[全部尝试](../../specs/10-product-extraction/evidence/attempts.json)。基础设施失败与任务失败分开记录。

## 文档使用评测

2026-11-28，隔离的 OpenCode 1.19.0 通过已有渠道调用 `openai/gpt-6.1-sol`。两道固定任务分别通过 MCP 和 CLI 各执行一次，检查条件搜索和商品提取证据。按修正后的评分器，四次执行全部通过。

原始评分为 2/4。两次回答已经读取并引用真实评分来源，但评分器要求必须经过某一个指南页面，因此误判失败。修正后检查实际来源、准确数值、调用记录与响应哈希。重新评分使用原来的执行记录，没有重跑模型。[执行证据](../../specs/11-website-and-documentation/evidence/documentation-evals.json)保留原始评分。

[尝试记录](../../specs/11-website-and-documentation/evidence/attempts.json)保留此前的模型不可用、传输与来源访问失败。这四次任务不代表普遍可靠性，也没有执行付款。日常客户端配置保持不变。

## 运行

```sh
pnpm check
pnpm eval:cli
pnpm eval:extraction
SHOPAGENT_EVAL_CLIENT=opencode SHOPAGENT_EVAL_MODEL=openai/gpt-6.1-sol pnpm eval:site
```

模型评测需要可用渠道，可能产生模型费用。开发集用于定位问题与改进，保留集用于检查已固定的方案。模型说完成，不等于数据库实际完成。
