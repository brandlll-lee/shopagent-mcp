# ShopAgent MCP

[English](./README.md)

为 AI 购物提供能力的 MCP Server。Codex 等外部客户端提供 Agent 运行时。本项目提供服务端。

## 当前状态

Spec 01 提供本地 Cloudflare Worker 和 MCP HTTP 端点。支持初始化、`ping` 和 `tools/list`。工具列表为空。购物工具由后续 Spec 交付。

MCP Inspector 和 Codex 已实际连接本地服务。GitHub Actions 已在 `main` 上通过，包括冻结安装、13 项测试、类型检查和 Worker 打包。结果见 [CI 运行](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45610085379)与[验收记录](./specs/01-bootstrap-mcp-server/status.md)。

## 环境要求

- Node.js **22.23.4**。版本记录在 `.node-version`。
- pnpm **10.20.0**。版本记录在 `package.json`。

本地服务开发和自动化检查不需要 Cloudflare 账号或 API 凭证。Codex 验证使用已有客户端账号，可能消耗模型用量。

## 快速开始

在项目目录执行：

```sh
pnpm install --frozen-lockfile
pnpm dev
```

端点为 **http://127.0.0.1:8787/mcp**。按 `x` 或 `Ctrl+C` 停止 Wrangler。再次执行 `pnpm dev` 即可重启。

请使用 MCP 客户端连接。用普通网页打开端点不会执行 MCP 初始化。

## 连接客户端

在第二个终端执行：

```sh
pnpm inspect --cli http://127.0.0.1:8787/mcp --method tools/list --quiet
```

预期结果：

```json
{ "tools": [] }
```

Inspector 网页界面和隔离 Codex 验证方法见[客户端说明](./docs/clients.md)。

## 开发检查

| 命令                                              | 用途                                |
| ------------------------------------------------- | ----------------------------------- |
| `pnpm install --frozen-lockfile`                  | 按锁文件安装依赖。                  |
| `pnpm dev`                                        | 启动本地 Worker。                   |
| `pnpm format:check`                               | 检查文件格式。                      |
| `pnpm lint`                                       | 执行静态检查。                      |
| `pnpm types`                                      | 生成 Worker 运行时和绑定类型。      |
| `pnpm typecheck`                                  | 生成 Worker 类型并检查 TypeScript。 |
| `pnpm test`                                       | 单次运行 Worker HTTP 测试。         |
| `pnpm check`                                      | 执行格式、静态、类型和测试检查。    |
| `pnpm build`                                      | 使用 Wrangler dry-run 打包 Worker。 |
| `pnpm inspect --web --config docs/inspector.json` | 打开 Inspector 网页界面。           |

CI 在 `main` 分支 push 时执行冻结安装、`pnpm check` 与 `pnpm build`。

## 项目结构

```text
src/index.ts                    Worker 路由、HTTP 校验与请求日志
src/mcp/server.ts               MCP Server 工厂
src/index.test.ts               路由、来源和日志测试
tests/mcp.integration.test.ts   官方客户端与协议测试
docs/                          客户端说明
specs/                         需求、状态和证据
.github/workflows/ci.yml        CI 检查
```

## 本地 HTTP 边界

Worker 监听 `127.0.0.1`。SDK 校验允许主机名 `localhost`、`127.0.0.1` 和 `[::1]`。带 Origin 的请求必须使用允许的主机名。命令行客户端可不带 Origin。这些检查不提供用户身份认证。

SDK 处理器使用服务器工厂。本应用不存储 MCP 会话状态。应用日志包含请求 ID、方法、路径、状态和耗时。请求正文、查询字符串和凭证头不会进入应用日志。HTTP 200 仍可能包含 JSON-RPC 错误。

## 交付流程

重大变更先创建编号英文 [Spec](./specs/README.md)。已批准的变更直接提交到 `main`。测试验证确定性行为。首个业务工具 Spec 开始执行 Agent 任务评测。当前基础服务不提供购物任务评分。
