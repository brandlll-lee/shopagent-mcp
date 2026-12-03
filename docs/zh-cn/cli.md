# 使用 CLI

CLI 直接调用 REST。它与 MCP 共用业务规则，不需要另外启动 Agent。

## 安装与访问

在仓库根目录执行 `pnpm install --frozen-lockfile`。使用 `pnpm cli`。当前包没有公开发布到 npm。

通过环境变量设置 `SHOPAGENT_API_URL` 与私密的 `SHOPAGENT_SESSION_TOKEN`。本地和远程业务调用都需要凭证。本地配置见[快速开始](./quickstart.md)。远程凭证由维护者签发，24 小时后失效。未设置 `SHOPAGENT_API_URL` 时，CLI 使用线上服务。

帮助、版本和 `tools` 命令不需要凭证。

## 搜索与读取

```sh
pnpm cli search shampoo --max-price 1500 --in-stock true --max-delivery-days 4
pnpm cli product OBF-0603084459384
pnpm cli tools
```

## 购物

```sh
pnpm cli cart create
pnpm cli cart get CART_ID
pnpm cli cart set CART_ID VARIANT_ID 2 --version 1
pnpm cli cart quote CART_ID
pnpm cli checkout CART_ID --file .local/checkout.json
pnpm cli checkout get CHECKOUT_ID
pnpm cli checkout details CHECKOUT_ID --file .local/details.json
pnpm cli checkout payment CHECKOUT_ID --file .local/payment.json
pnpm cli order ORDER_ID
```

大写 ID 是占位符。用前一步返回的 ID 替换。`--file` 读取 JSON 文件。也支持 `--stdin` 与 `--json`，每次只能选择一个来源。输入上限是 32 KiB。

## 直接调用工具名

```sh
pnpm cli call search_products --json '{"q":"shampoo","max_price":1500}'
```

在 PowerShell 中优先使用 JSON 文件，避免引号转义改变内容。全部参数见[工具参考](./tools.md)。

## 错误与重试

成功结果写入 stdout。失败结果写入 stderr，退出码为 1。`transport_uncertain` 表示结果未知。读取现有资源，或使用原参数和原动作键重试。CLI 不会自动重试写入。

购物车修改使用绝对数量。创建购物车不是幂等操作。购物车金额小计不等于含配送的总价，结账前调用 `quote_cart`。付款链接不代表已付款。
