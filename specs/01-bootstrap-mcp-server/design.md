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

| 部分      | 方案                                      |
| ------- | --------------------------------------- |
| 语言      | TypeScript，启用严格类型检查                     |
| 环境      | Node.js 22.23.4 开发环境，Cloudflare Workers 运行环境 |
| 包管理     | pnpm，固定 `packageManager`，提交锁文件          |
| MCP     | 官方 MCP Server 与 Client SDK              |
| HTTP 处理 | Cloudflare 官方最小示例采用的 SDK createMcpHandler，使用服务器工厂           |
| 开发与打包   | Wrangler                                |
| 测试      | Vitest 与兼容版本的 Workers 测试支持              |
| 格式与静态检查 | Biome                                   |
| CI      | GitHub Actions                          |

实现时先核对这些工具的已发布稳定版本、引擎要求及互相兼容性。记录采用版本。SDK 示例使用新包名时，以实际发布包和类型定义为准。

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
└── clients.md                   # Inspector 与 Codex 的实际连接方式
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
