# ShopAgent content contract

## Home copy

Use these English and Simplified Chinese statements as the initial copy. Check final line wrapping in the rendered layouts.

| Element            | English                                                                                      | Simplified Chinese                                                             |
| ------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Main title         | Shopping tools for AI agents.                                                                | 让 AI Agent 调用购物工具。                                                     |
| Introduction       | Connect your agent to product search, carts, checkout, and test payments through MCP or CLI. | 通过 MCP 或 CLI，让你的 Agent 搜索商品、管理购物车、创建结账单并完成测试支付。 |
| Main action        | Connect with MCP                                                                             | 连接 MCP                                                                       |
| Second action      | Use the CLI                                                                                  | 使用 CLI                                                                       |
| Repository action  | View source                                                                                  | 查看源码                                                                       |
| MCP panel          | Connect an agent                                                                             | 连接 Agent                                                                     |
| CLI panel          | Read the CLI guide                                                                           | 阅读 CLI 指南                                                                  |
| Data section       | Product facts you can trace.                                                                 | 商品信息有据可查。                                                             |
| Data text          | Read 100 Open Beauty Facts products with recorded extraction and review.                     | 查看 100 条 Open Beauty Facts 商品及其提取、审核记录。                         |
| Evaluation section | Inspect the results.                                                                         | 查看评测结果。                                                                 |
| Evaluation text    | Check recorded calls, scored tasks, and known limits.                                        | 查看调用记录、任务评分和已知限制。                                             |
| Demo condition     | Prices, stock, and delivery are simulated. Payments use Stripe Sandbox.                      | 价格、库存和配送为模拟数据。支付使用 Stripe Sandbox。                          |

State the demo conditions once below the home examples. Use one linked title below each panel. Keep attribution links in the footer. Put evaluation scores, methods, and qualifications on the evaluation page. Put access instructions on the connection page.

Do not describe ShopAgent as the model or the Agent runtime. ShopAgent provides tools and business services. An external client runs the Agent.

## Documentation inventory

English article routes are under `/docs/`. Add the equivalent route under `/zh-cn/docs/` for each article. The index is the documentation landing page. Tool fragments retain the exact tool names in both locales.

| Slug                  | Navigation title            | Mode        | Required content                                                                                               | Existing source                                               |
| --------------------- | --------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Index                 | Overview                    | Explanation | What runs in ShopAgent, what runs in the client, and where to start.                                           | `README.md`, `docs/agent-guide.md`                            |
| `quickstart/`         | Run your first search       | Tutorial    | Requirements, local setup, a search, the expected response, and next step.                                     | `README.md`, `docs/cli.md`                                    |
| `connect/`            | Connect an agent            | How-to      | Hosted and local URLs, invitation access, private credential configuration, and tested client examples.        | `docs/clients.md`                                             |
| `cli/`                | Use the CLI                 | How-to      | Repository use, local package installation, flags, file input, output, and exit behavior.                      | `docs/cli.md`                                                 |
| `tools/`              | Tool reference              | Reference   | All twelve operations, MCP input, REST mapping, CLI mapping, output, and errors.                               | `docs/tools.md`, `src/mcp/server.ts`, `cli/bin/shopagent.mjs` |
| `shopping/`           | Complete a test purchase    | Tutorial    | Search, select, cart, quote, checkout, buyer approval, test payment, and order status.                         | `docs/agent-guide.md`, `docs/clients.md`                      |
| `catalogue/`          | Product data                | Reference   | Product and variant IDs, packages, money, filters, sorting, pages, source, and simulated offers.               | `data/README.md`, `src/catalog/contracts.ts`                  |
| `product-extraction/` | Extract and review products | How-to      | Source import, model setup, validation, corrections, review, freeze, score, and publication.                   | `docs/product-extraction.md`                                  |
| `tracing/`            | Trace a request             | Explanation | Trace IDs, spans, request correlation, private logs, and how to follow one recorded call.                      | `docs/tracing.md`                                             |
| `evaluations/`        | Evaluate an agent           | Explanation | Fixed tasks, development and holdout sets, scoring, invalid runs, actual results, and limits.                  | `evals/README.md`, public Spec evidence                       |
| `deployment/`         | Deploy the service          | How-to      | Local and hosted configuration, Cloudflare, D1 migrations, secrets, Stripe events, and release checks.         | `docs/deployment.md`                                          |
| `troubleshooting/`    | Resolve an error            | How-to      | Expired invitations, model access, missing data, version conflict, uncertain completion, and pending payments. | Existing client, CLI, and tool guides                         |

The inventory has twelve pages per locale, including the index. Group the sidebar into Get started, Shopping, Data, and Operations. Section labels describe actual categories. Use no decorative overline above the page title.

Keep each article in its stated writing mode. A tutorial links to complete parameter definitions rather than inserting the reference into every step. A reference states facts rather than narrating the learning journey.

## First search

The quickstart starts with the repository and its pinned toolchain. It produces a visible product response before any cart work.

Use `pnpm install --frozen-lockfile`, `pnpm db:setup`, and `pnpm dev` for local setup. In another terminal, set `SHOPAGENT_API_URL` to the loopback origin. Use the current `pnpm cli search` command from `docs/cli.md`.

Show the hosted route separately. State that remote MCP and CLI calls need an operator-issued invitation. Public `/llms.txt` and `/products.json` remain available without it. Do not confuse public feed access with permission to call hosted tools.

Show Bash and PowerShell commands where environment-variable syntax differs. Verify each published command in the indicated shell. Separate placeholders from commands that can run unchanged. A resource ID comes from an earlier result.

The connect page has client tabs only for configurations verified during implementation. Cover Codex, OpenCode, and Cursor. Preserve the user's ordinary client configuration during tests. Record client versions. Link to a client's official documentation if a setup requires an external step.

## Tool reference

Create one section for each current tool:

- `search_products`
- `search_products_batch`
- `get_product`
- `create_cart`
- `get_cart`
- `set_cart_item`
- `quote_cart`
- `create_checkout`
- `get_checkout`
- `set_checkout_details`
- `prepare_payment`
- `get_order`

Each section contains purpose, access, input fields, required state, defaults, limits, output, effects, and recovery guidance. Put parameters in field rows. Put a valid request and a representative response in the example column. Match examples to actual schemas and route conversion.

Explain absolute cart quantities, server-owned IDs, version checks, and idempotency keys at the affected operations. A timeout is not proof of failure. `create_cart` can create another cart if repeated. An identical checkout retry uses the same key and payload. A changed payload does not reuse that key.

Payment documentation distinguishes an approved checkout, a pending payment session, and a paid order. Buyer approval is separate from Agent tool permission. Payment examples use test data.

## Data and evaluation copy

Explain `size`, `pack_quantity`, and `total_quantity` with one concrete package example. Explain purchase quantity separately. Use integer SGD cents for price examples. An unknown value remains unknown.

The extraction guide states the actual DeepSeek API model and configured correction limit. Review examples distinguish reference labeling from candidate publication review. State that the current 100-record release uses user-authorized AI-assisted review.

The evaluations page links to each relevant public run separately. The Spec10 result is 98/100 package matches and 66/100 exact six-field matches against its frozen AI-assisted references. State the 60/40 split and the strict string-match limit. Four shopping regressions are four executions, not proof of production reliability.

Use the current evidence file as the source of a displayed number. Read known fields during the site build. Do not fetch changing GitHub counts into the interface or manufacture adoption claims.

## Editorial checks

Write direct sentences and use active verbs. Put a condition before the step it controls. Keep one action in each numbered instruction. Link a technical term to its definition when it first appears.

Use one name for one thing. Do not call a checkout a paid order. Do not call package count purchase count. Use sentence case for headings. Keep operation names and fields in code font.

Remove marketing filler, repeated summaries, decorative labels, unrelated background, and unsupported guarantees. Each page starts with the reader's task or the fact being defined.

No user-facing text describes a design reference or claims affiliation with another product. External technical links provide instructions, source attribution, or evidence only.
