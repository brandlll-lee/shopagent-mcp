# 提取和审核商品

模型读取公开原文，提取统一字段。程序检查结构与证据，审核后才写入商品目录。

## 固定数据

`data/extraction-source.json` 包含 100 条 Open Beauty Facts 记录。60 条为开发集，40 条为保留集。同品牌同名商品留在同一组。

## 调用模型

通过本机环境提供 `DEEPSEEK_API_KEY`，或使用现有 OpenCode 中的 DeepSeek 密钥。脚本不修改该配置。

```sh
pnpm catalog:extract development
```

脚本直接调用官方 `https://api.deepseek.com/chat/completions`，模型名为 `deepseek-flash`。输入包括公开商品文字、输出 Schema 和提取规则，不包含参考答案。

Zod 与证据检查验证输出。内容错误会带字段反馈交给模型，最多纠正两次。网络失败停止运行。已有记录可以续跑。原始结果与用量保存在私密的 `.local/spec10/`。

## 参考答案与发布审核

```sh
pnpm catalog:review reference
pnpm catalog:review freeze
pnpm catalog:extract holdout
pnpm eval:extraction
pnpm catalog:review publication
```

参考审核页面让审核者只看原文填写答案，再冻结评分标准。发布审核页面让审核者检查模型候选，修正后批准发布。两者用途不同。

当前 100 条记录使用用户授权的 AI 辅助审核。它不是独立真人审核。审核通过不等于模型原本答对。修正结果不增加模型分数。

## 发布

```sh
pnpm db:migrate
pnpm catalog:publish
```

发布要求 100 条决定全部批准，并与来源及候选哈希匹配。数据库在一个事务中更新。`pnpm catalog:release` 可以重放已提交版本。

## 规格与评分

两包各 50 片表示 `size: {value:50, unit:"piece"}`、`pack_quantity:2`、`total_quantity:100`。购买数量单独记录。

2026-11-28 的 `deepseek-flash` 结果是包装匹配 98/100，六字段严格匹配 66/100。严格匹配不接受不同措辞。参考答案来自 AI 辅助审核，不能视为真人语义准确率。完整分组与证据见[评测说明](./evaluations.md)。
