# ShopAgent MCP

官网：https://shopagent-mcp-demo.xlee33333.workers.dev/

使用文档：[简体中文](https://shopagent-mcp-demo.xlee33333.workers.dev/zh-cn/docs/) · [English](https://shopagent-mcp-demo.xlee33333.workers.dev/docs/)

[English](./README.md)

本地购物 MCP Server，支持商品搜索、会话独立购物车、结账摘要和 Stripe Sandbox 测试付款。Codex 等外部客户端提供 Agent 运行时。MCP 与 REST 共用业务函数、本地 D1 数据库和调用追踪。

## 云端演示

访问地址：**https://shopagent-mcp-demo.xlee33333.workers.dev/mcp**。请向维护者获取私密访问凭证，有效期为 24 小时。工具发现与业务调用均需凭证。通过客户端的私密请求头或环境变量配置。当前使用手动 Bearer 配置。健康检查地址为 `/health`。

云端使用独立 D1。下方仍可按步骤本地运行。主分支先通过 CI 检查，再自动部署并验证线上接口。详见[部署与恢复说明](./docs/deployment.md)，包含凭证撤销、Stripe Sandbox、密钥和远程评测。商品报价为模拟数据，付款只用测试环境。

公开的[发现文档](https://shopagent-mcp-demo.xlee33333.workers.dev/llms.txt)链接到[Agent 使用指南](./docs/agent-guide.md)和[商品 feed](https://shopagent-mcp-demo.xlee33333.workers.dev/products.json)。读取这些公开资料不需要邀请。MCP 工具发现和业务调用仍需凭证。Feed 与 MCP 共用 D1 商品数据。跟随 `next_page` 可读完 100 个规格。结账前须通过工具重新查询。

## 商品数据

目录包含来自 Open Beauty Facts 的 100 条真实商品记录。目前为 100 个商品、100 个规格，涵盖洗发水、香皂、牙膏、面霜和除味产品。保留来源名称、品牌、容量、成分和条码。**价格、库存和配送时间均为模拟数据。** 商品链接用于查阅来源，不是付款链接。

包含 [Open Beauty Facts](https://world.openbeautyfacts.org/) 数据，按 [Open Database License](https://opendatacommons.org/licenses/odbl/1.0/) 提供。详见[数据来源与许可](./data/README.md)。离线提取使用 DeepSeek Flash，审核后发布至 D1。服务端搜索读取已审核数据。

## 快速开始

需要 Node.js **22.23.4**、pnpm **10.20.0**。评测检查和可选的数据导入需要 Python **3.11+**。本地开发和确定性检查不需要 Cloudflare 账号或 API 凭证。

实际托管测试付款另需 Stripe Sandbox 凭证。商品功能和确定性测试可以独立运行。

```sh
pnpm install --frozen-lockfile
pnpm db:setup
pnpm dev
```

MCP 地址为 **http://127.0.0.1:8787/mcp**。服务监听本机回环地址。本地 D1 数据保存在 `.wrangler/`，正常重启会保留。`db:setup` 建表并导入固定目录，重复执行不会新增重复记录。

## 工具和接口

| MCP 工具                | REST 接口                                        | 功能                                 |
| ----------------------- | ------------------------------------------------ | ------------------------------------ |
| `search_products`       | `GET /agent/v1/products`                         | 过滤、排序和分页查询规格。           |
| `search_products_batch` | `POST /agent/v1/products/batch`                  | 一次搜索 1–10 个购物清单项目。       |
| `get_product`           | `GET /agent/v1/products/:product`                | 查询详情、规格、来源成分和溯源资料。 |
| `create_cart`           | `POST /agent/v1/carts`                           | 创建独立购物车。                     |
| `get_cart`              | `GET /agent/v1/carts/:cart_id`                   | 查询当前会话购物车。                 |
| `set_cart_item`         | `PUT /agent/v1/carts/:cart_id/items/:variant_id` | 检查版本后设置绝对包装数量。         |
| `quote_cart`            | `GET /agent/v1/carts/:cart_id/quote`             | 获取当前到手总价。                   |
| `create_checkout`       | `POST /agent/v1/carts/:cart_id/checkout`         | 幂等创建待用户确认的结账摘要。       |
| `get_checkout`          | `GET /agent/v1/checkouts/:checkout_id`           | 查询本会话摘要及其有效状态。         |
| `set_checkout_details`  | `PUT /agent/v1/checkouts/:checkout_id/details`   | 付款前修改收货资料。                 |
| `prepare_payment`       | `POST /agent/v1/checkouts/:checkout_id/payment`  | 创建或恢复已批准的测试付款会话。     |
| `get_order`             | `GET /agent/v1/orders/:order_id`                 | 查询本会话订单及已验证的付款状态。   |

MCP 和 REST 共用业务函数。价格使用整数新币分，表示一个销售包装的价格。单位价格按每 100 ml、100 g 或适合比较的件数计算。缺失信息保持未知。工具不预留库存。付款准备会创建测试订单和 Stripe 托管测试链接。只有签名及订单事实匹配的通知才能标记已付款。

## 购物车与结账摘要

运行 `pnpm db:setup` 后，执行 `pnpm session:create` 创建本地会话。命令仅输出一次令牌。请妥善保管，通过 `Authorization: Bearer ...` 传入 REST，或通过 MCP 客户端的环境变量配置。数据库只存令牌摘要。一个会话可以有多个独立购物车。先调用 `create_cart`，保存服务端返回的购物车 ID；此凭证不代表已验证真实用户身份。

修改前先读取购物车版本。数量表示“设为几包”，不做累加。版本不符时重新读取。后端根据当前价格和库存校验并计算商品小计。运费、税费和最终应付金额保持 `null`。

创建结账摘要需提供购物车 ID、版本、当前报价总额及单次动作的幂等键。收货资料可以稍后补齐。响应不确定时，用同一个键和相同参数重试。数据库约束确保并发重试只生成一份摘要。同一键改用不同参数会返回冲突。

摘要状态为 `ACTIVE`。购物车或相关商品事实变化后，有效状态变为 `STALE`。新加坡六位邮编的新摘要另外提供 `payment_quote`，按有版本号的演示政策，明确使用模拟零运费、零税费和应付总额。旧摘要保持原样。价格和库存仍为模拟数据。详见[客户端配置](./docs/clients.md)。

## 测试付款闭环

在被 Git 忽略的 `.dev.vars` 中配置 Stripe 测试密钥与 Webhook 签名密钥。通过 Stripe CLI 将签名事件转发到 `/webhooks/stripe`。[完整配置步骤](./docs/clients.md#stripe-sandbox)包含命令。密钥不可提交。实际测试付款需要 Stripe Sandbox 账号，确定性测试使用受控测试接口。

创建结账摘要后，在可信本地终端运行 `pnpm review:create <checkout-id>`。买家打开私密链接，核对商品、地址、摘要、模拟收费及总额后点击确认。确认令牌有效期为十五分钟，独立于 Agent 工具。它不代表已验证真实身份。

Agent 调用 `prepare_payment`，提交摘要 ID、资料版本、预期总额和单次动作的幂等键，得到待付款订单及测试链接。使用官方测试卡完成付款。签名通知更新为 `PAID` 后，`get_order` 才能查出已付款。生成链接或返回页面都不能证明付款成功。

响应不确定时，用同一键和相同参数重试。后端先持久化订单，再用稳定的 Stripe 幂等键创建付款会话。超过二十三小时仍未确认的动作需核对。过期付款需要新摘要和新批准。系统拒绝正式环境密钥。本地演示不处理真实资金、履约或库存预留。

`pnpm test:scale` 在隔离 D1 中检查 300 和 30,000 个规格。它不会替换日常开发数据库。

```json
{
  "q": "shampoo",
  "in_stock": true,
  "max_price": 1600,
  "max_delivery_days": 4,
  "sort": "unit_price",
  "unit_basis": "ml"
}
```

关键词使用 FTS5、单词前缀和明确的别名规则。全词未匹配时可回退到部分词匹配，并在结果中说明。价格、库存等硬条件不会放宽。支持相关性、包装价格和可比较的单位价格排序。目录版本不变时，分页顺序保持稳定。详见[英文工具说明](./docs/tools.md)。

D1 在返回数据前完成排序和分页。每次候选查询最多返回 `limit + 1` 条记录。种子导入会生成精确的单位价格排序键。数据库升级后需运行 `pnpm db:setup`。数据库扫描和较深分页仍可能增加成本；本地规模测试不代表生产负载保证。

## 连接客户端

在另一个终端执行：

```sh
pnpm inspect --cli http://127.0.0.1:8787/mcp --method tools/list --quiet
```

结果应列出上述十二个工具。[客户端说明](./docs/clients.md)包含 Inspector 调用方法和隔离 Codex 验证方法。隔离验证不会修改日常 MCP 配置。

## 验证

Spec08 新增 24 次开发集与 12 次保留集购物流程评测。使用隔离 OpenCode 和现有 `openai/gpt-6.1-terra` 配置。分别核对数据库结果与端到端 Trace，不以模型回复代替实际状态。详见 [Spec08 状态](./specs/08-purchase-lifecycle/status.md)及[评测说明](./evals/README.md#purchase-lifecycle-evaluation)。

```sh
pnpm check
pnpm build
```

`check` 执行格式、静态检查、类型检查、真实本地 D1 与 HTTP 测试，以及评测评分器测试。`build` 使用 Wrangler dry-run 打包。推送 `main` 后，CI 执行冻结安装、检查和构建。

商品评测保留 12 个任务，每个运行 3 次。购物车与结账新增 8 个任务，共 24 次，核对数据库结果。运行 `pnpm eval:prepare` 并启动服务后，分别执行 `pnpm eval` 与 `pnpm eval:checkout`。完成后用 `pnpm db:seed` 恢复普通目录。实际结果见 [Spec03 状态](./specs/03-catalog-query-and-checkout/status.md)。隔离 Codex 或 OpenCode 进程连接真实本地 MCP，自动核对规格 ID、价格、包装数量、过滤条件、未知资料和恶意商品文字处理。保存实际调用证据。详见[评测说明](./evals/README.md)和 [Spec 02 状态](./specs/02-product-catalog/status.md)。

付款 EDD 新增六个固定任务，每个运行三次，检查独立批准、摘要过期、响应不确定后的重试、订单归属和已验证的付款状态。详见[评测配置](./evals/README.md#payment-evaluation)和 [Spec04 结果](./specs/04-orders-and-test-payments/status.md)。

新增发现评测有两个任务，各执行三次。评分检查真实 HTTP 读取和认证 MCP 商品调用。详见[发现评测](./evals/README.md#discovery-evaluation)。

## 项目结构

```text
src/catalog/    契约、规范化、D1 业务函数、REST 和调用日志
src/cart/       会话、购物车、结账摘要和重试处理
src/http/       共用的有界 JSON 正文读取
src/payment/    买家确认、持久化订单、Stripe 会话和签名通知
src/mcp/        十二个 MCP 工具
src/index.ts    HTTP 路由、来源检查和请求日志
data/           真实数据子集、人工核对映射和模拟销售条件
migrations/     D1 SQL 迁移脚本
scripts/        数据导入、种子生成和隔离评测
tests/          D1、REST、MCP HTTP 和协议测试
evals/          固定任务、测试商品、输出格式和评分器
docs/           工具和客户端说明
specs/          英文需求、设计、状态和证据
.github/        主分支 CI
```

## 本地服务边界

Host 和 Origin 检查允许 `localhost`、`127.0.0.1` 和 `[::1]`。命令行客户端可以省略 Origin。这些检查不是用户身份认证。云端接受配置的 HTTPS 地址和 Origin。MCP 与 Agent REST 均需有效邀请凭证。

HTTP 请求与业务调用通过请求 ID 关联。W3C 追踪上下文贯通客户端请求、Worker、业务函数、D1 和 Stripe 调用。后续买家确认和付款通知通过关联记录指向原操作。日志不记录原始查询、正文、凭证或完整工具输出。MCP 的 HTTP 200 仍可能包含工具失败。详见[追踪说明](./docs/tracing.md)。本应用不存储 MCP 会话状态。

## 交付方式

重大变更先写编号英文 [Spec](./specs/README.md)。已批准的变更使用 Conventional Commits 直接提交 `main`。SDD 确定范围，TDD 验证业务，EDD 验证外部 Agent 使用工具的结果。

目标评测和引导式回归请见 [evals/README.md](./evals/README.md)。Spec 07 分别记录任务完成、安全问题、执行故障和保留集结果。

Spec 07 的 Terra 目标评测：开发集 **41/42**，保留集 **18/18**，无无效执行，开发集出现 1 次商品事实安全错误。详见[实际证据和限制](./specs/07-real-world-agent-evaluations/evidence.md)。这是固定 Demo 基线，不代表生产可靠性。

[Spec 08 实现](./specs/08-purchase-lifecycle/spec.md)加入独立购物车、结账幂等、购物车锁、收货资料版本和关联追踪。实际验收结果见[交付状态](./specs/08-purchase-lifecycle/status.md)。

Spec08 生命周期验收：开发集 **24/24**，保留集 **12/12**，追踪检查全部通过。两组由同一作者设计；修复评测程序时已查看保留用例，因此不属于独立盲测。详见[证据与限制](./specs/08-purchase-lifecycle/evidence.md)。

## 购物 CLI

运行 `pnpm cli --help` 查看购物命令。CLI 通过 REST 调用与 MCP 相同的十二个业务操作。请在环境变量 `SHOPAGENT_SESSION_TOKEN` 中私密配置访问凭证。安装、命令和重试方式见 [CLI 指南](docs/cli.md)。`pnpm test:cli` 检查命令与网络边界；`pnpm test:cli-package` 验证独立安装。

商品提取、校验、审核和发布步骤见[数据处理指南](./docs/product-extraction.md)。本次审核由用户授权 AI 协助完成，并非独立真人审核。
