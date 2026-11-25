# Spec 01 Local Verification

检查日期：2026-11-25，时区 Asia/Shanghai。

## 代码与环境

- 初始 Spec 提交：`c5d9e18b7c43d3b3889774cb7ff143706d28b1d8`。
- 实现提交：`7d1d9ec1bce6106152802b04a61bd73c86a19592`。
- 干净检出验证版本：`1dee3e222cef01f9e48fce507f2cf6f57997fea5`。
- 运行环境：Windows 本地验证；`ubuntu-latest` 执行 GitHub 托管 CI。
- Node.js `22.23.4`，pnpm `10.20.0`。
- MCP Server / Client SDK `2.4.0`，Inspector `2.16.0`。
- Wrangler `4.168.0`，Vitest `5.1.1`，Cloudflare Vitest plugin `1.9.2`。
- TypeScript `7.0.2`，Biome `2.6.9`，Codex CLI `0.172.0`。

开发验证使用临时隔离工具链。未修改系统 Node.js 或 pnpm 安装。具体项目依赖见锁文件。

客户端连接时的应用源码与上述验证版本一致。最后的修复提交只涉及换行规则与文档格式。

## SDD 与 TDD

先提交 Spec，再实现其需求。以下为开发时实际观察到的红灯与绿灯。此表记录观察结果，不替代命令输出。

| 测试行为      | 红灯观察                                     | 实现后结果                              |
| ------------- | -------------------------------------------- | --------------------------------------- |
| 未知路由      | 预期 404，实际 501                           | 返回 404                                |
| 请求完成日志  | 预期一条日志，实际零条                       | 一条结构化日志，敏感标记未写入          |
| MCP 连接      | 端点返回 404，官方客户端无法连接             | 官方客户端连接并取得空工具列表          |
| HTTP 来源边界 | 恶意来源未按要求返回 403                     | SDK 校验返回 403，合法请求通过          |
| 干净检出      | Windows 换行转换及未格式化文档使格式检查失败 | 固定 LF，并格式化文档；干净检出检查通过 |

最终自动化测试为两个测试文件、13 项测试。测试使用 Workers 运行环境和官方 Client SDK。客户端请求经过 Worker 的 HTTP 入口。

## 干净检出

从本地 Git 创建独立 clone。目录最初不含 `node_modules`。使用上述固定环境执行：

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm build
```

三条命令退出码均为 0。`pnpm check` 包含格式、静态、类型及测试检查。打包结果为 672.71 KiB，gzip 133.98 KiB。Wrangler 明确输出 dry-run 退出信息。

锁文件前后 SHA-256 相同。检查后无已跟踪文件差异。临时 clone 已清理。

原始命令输出见 [clean-validation.txt](./clean-validation.txt)。执行时间、退出码和文件摘要见 [clean-validation.json](./clean-validation.json)。

## 本地启停

执行 `pnpm dev`，观察 Wrangler 就绪于 `127.0.0.1:8787`。通过真实 HTTP 请求查询工具列表，得到 HTTP 200 和 `tools: []`。

按 Wrangler 的 `x` 正常停止，进程退出码为 0。再次执行同一命令，服务再次就绪。Inspector 和 Codex 随后连接此服务。验证结束后再次正常停止。

## Inspector

执行以下 CLI 命令，退出码为 0：

```sh
pnpm inspect --cli http://127.0.0.1:8787/mcp --method tools/list --quiet
```

输出见 [inspector-cli.json](./inspector-cli.json)。网页模式使用相同端点的只读服务器配置。使用 agent-browser 检查连接并保存[截图](./inspector-tools.png)。

实际结果：`Connected`，服务名 `shopagent-mcp`，版本 `0.1.0`，协议 `2025-11-25`，`Tools (0)`。协议面板显示 `tools/list` 返回空列表。

Inspector 的 Session 标签是客户端界面信息。应用是否保存会话以 SDK 配置及协议头测试为准。自动化测试确认旧版初始化响应不含 `Mcp-Session-Id`。

## Codex

运行独立 `codex exec` 进程。使用 `--ignore-user-config`、`--ephemeral`、只读沙箱及单次 `mcp_servers` 设置。运行时只有本次注册的本地 MCP 端点。已有自定义模型提供方通过进程设置和环境凭证接入。

临时回环 HTTP 转发器仅保存方法、关联 ID、客户端信息和选定响应字段。实际链路为 Codex → `127.0.0.1:8788` → Worker `127.0.0.1:8787`。

已观察到：

1. `initialize` 返回 HTTP 200、正确服务身份和 `2025-06-18` 协议。
2. `notifications/initialized` 返回 HTTP 202。
3. `tools/list` 返回 HTTP 200 和 `tools: []`。
4. Codex 正常结束，退出码为 0。
5. 用户配置的 SHA-256 前后相同。项目未创建持久化 MCP 配置。

脱敏证据见 [codex-connection.json](./codex-connection.json)。连接说明见 [docs/clients.md](../../../docs/clients.md)。模型最终回答只作为补充，不作为协议成功的唯一证据。

## Git 与 CI

`git check-ignore` 已核验 `.env`、`.env.local`、`.dev.vars`、`.dev.vars.local`、`.local/`、`node_modules/` 与 `dist/`。

已检查提交文件清单。未提交客户端凭据或原始客户端日志。凭据模式扫描未发现匹配项。

使用 actionlint `1.7.12` 检查 `.github/workflows/ci.yml`，退出码为 0。工作流对 PR 和 `main` push 执行冻结安装、统一检查和 dry-run 打包。Actions 使用固定提交 SHA。

远程仓库：[brandlll-lee/shopagent-mcp](https://github.com/brandlll-lee/shopagent-mcp)。本地提交已推送到 `main`。

真实 push CI 已通过：[运行 45610085379](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45610085379)。检查版本为 `f1c32d6c0b73af9e212f346298b0fc4f814ab188`。冻结安装、统一检查、13 项测试与 dry-run 打包全部成功。机器记录见 [github-push-ci.json](./github-push-ci.json)。PR 触发验证见下方记录。

真实 PR CI 已通过：[运行 45610398365](https://github.com/brandlll-lee/shopagent-mcp/actions/runs/45610398365)。事件为 `pull_request`，源提交为 `10f19da7ea95bdbc043f2f29c5f2a5999847941f`。冻结安装、统一检查和 dry-run 打包全部成功。机器记录见 [github-pr-ci.json](./github-pr-ci.json)。

[PR #1](https://github.com/brandlll-lee/shopagent-mcp/pull/1)承接已批准的本地交付，补齐托管验收记录。应用实现已先推送 `main`。PR 进入审查，尚未合并。

## EDD 边界

本次验证 MCP 协议与客户端兼容性。当前没有业务工具，因此不报告购物成功率、模型成本或任务评分。首个业务工具 Spec 将定义可评分的 Agent 任务。
