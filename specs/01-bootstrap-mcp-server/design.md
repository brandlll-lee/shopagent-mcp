# Spec 01 Technical Design

## 1. 运行边界

```text
MCP Client / MCP Inspector
          |
          | HTTP: localhost:8787/mcp
          v
Cloudflare Worker
          |
          v
Official MCP handler
          |
          v
Fresh MCP Server
          |
          v
tools: []
```

单仓库、单包、单 Worker。业务数据存储在后续涉及数据的 Spec 中设计。

## 2. 技术选择

| 部分           | 方案                                                               |
| -------------- | ------------------------------------------------------------------ |
| 语言           | TypeScript，启用严格类型检查                                       |
| 环境           | Node.js 22.23.4 开发环境，Cloudflare Workers 运行环境              |
| 包管理         | pnpm，固定 `packageManager`，提交锁文件                            |
| MCP            | 官方 MCP Server 与 Client SDK                                      |
| HTTP 处理      | Cloudflare 官方最小示例采用的 SDK createMcpHandler，使用服务器工厂 |
| 开发与打包     | Wrangler                                                           |
| 测试           | Vitest 与兼容版本的 Workers 测试支持                               |
| 格式与静态检查 | Biome                                                              |
| CI             | GitHub Actions                                                     |

已采用的固定版本如下。完整传递依赖见 `pnpm-lock.yaml`。

| 依赖                              | 版本              |
| --------------------------------- | ----------------- |
| Node.js / pnpm                    | 22.23.4 / 10.20.0 |
| MCP Server / Client SDK           | 2.4.0 / 2.4.0     |
| MCP Inspector                     | 2.16.0            |
| Wrangler                          | 4.168.0           |
| TypeScript                        | 7.0.2             |
| Vitest / Cloudflare Vitest plugin | 5.1.1 / 1.9.2     |
| Biome                             | 2.6.9             |
| Zod                               | 4.6.7             |

版本来自 npm 已发布包及其引擎和 peer dependency 元数据。本地冻结安装、类型检查与测试核验兼容性。Inspector 的 Node.js 要求决定本项目的补丁版本。

SDK 和处理器负责协议、传输及来源校验。应用入口负责路径分发和最小请求日志。

## 3. 文件职责

以下为本次预期文件。工具链自动生成的类型文件按实际需要提交。

```text
src/
├── index.ts                     # Worker HTTP 入口与请求完成日志
├── index.test.ts                # 路由与日志行为测试
└── mcp/
    └── server.ts                # MCP Server 工厂
tests/
└── mcp.integration.test.ts      # 官方客户端通过 Worker HTTP 验证协议
docs/
├── clients.md                   # Inspector 与 Codex 的实际连接方式
└── inspector.json              # 本地 Inspector 只读服务器配置
.github/workflows/ci.yml
.gitignore
.node-version
biome.json
package.json
pnpm-lock.yaml
tsconfig.json
vitest.config.ts
wrangler.jsonc
README.md
README.zh-CN.md
```

已有 `specs/` 保留。实现期间需要改变本表职责时，同步本设计。

## 4. 生命周期

Worker 创建可复用的 HTTP handler。handler 接收工厂，为请求创建 MCP Server。

SDK 的 `createMcpHandler` 提供当前发现流程和旧版 Streamable HTTP 兼容路径。官方客户端测试覆盖当前流程；原始初始化测试覆盖 `2025-11-25`。Inspector 实际协商 `2025-11-25`，Codex 实际协商 `2025-06-18`。应用不保存会话 ID。旧版初始化响应的会话头为空。

工厂只声明 `tools` 能力。空工具集通过 SDK 的请求处理注册接口提供 `tools/list`，未知工具调用返回 `InvalidParams`。应用不实现 JSON-RPC 分发器。

服务信息中的版本从 `package.json` 读取。应用不维护第二份版本常量。

测试在每次运行结束时释放 Client、HTTP transport 和 Worker 测试资源。

## 5. HTTP 日志

应用为请求生成请求 ID。日志包含方法、URL pathname、响应状态和耗时。

日志记录采用字段白名单。失败时记录稳定分类。SDK 的详细错误继续通过其标准协议响应返回。

本 Spec 不增加通用观测框架。HTTP 日志与后续工具调用 Trace 各自记录其真实可观察结果。

## 6. 验证与发布边界

`pnpm check` 聚合格式检查、静态检查、类型检查和测试。`pnpm build` 调用 Wrangler dry-run。

CI 执行上述命令。云部署、GitHub 远程仓库创建和 PR 合并各按实际授权执行。

本次实现先在本地验证，再记录真实客户端连接。CI 结果必须来自实际 GitHub Actions。

Host 与 Origin 校验直接调用 SDK 导出的校验函数。允许的主机名为 `localhost`、`127.0.0.1` 和 `[::1]`。Origin 校验采用 SDK 的主机名语义。命令行请求可以省略 Origin。开发监听地址为 `127.0.0.1`。

Codex 验证使用独立进程和 `--ignore-user-config`。单次参数只注册本地 `shopagent` 端点。已有自定义模型提供方通过单次设置与进程环境传入。临时回环转发器只记录协议字段。验证前后核对用户配置的 SHA-256。项目不保存客户端凭证。
