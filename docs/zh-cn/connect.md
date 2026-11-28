# 连接 Agent

本地 MCP 地址是 `http://127.0.0.1:8787/mcp`。先执行 `pnpm db:setup` 与 `pnpm dev`。线上地址是 `https://shopagent-mcp-demo.xlee33333.workers.dev/mcp`。

## Operator access

维护者运行 `pnpm session:create --remote` 签发 24 小时邀请。将收到的凭证保存在本机环境变量 `SHOPAGENT_SESSION_TOKEN`。它决定购物车归属。不要放进提示词、URL 或 Git。

## Codex

已验证 codex-cli 0.172.0。通过进程参数配置服务，不修改日常配置。

```toml
mcp_servers = { shopagent = { url = "https://shopagent-mcp-demo.xlee33333.workers.dev/mcp", bearer_token_env_var = "SHOPAGENT_SESSION_TOKEN" } }
```

把这段配置通过 `codex exec -c` 传入。使用 `--ignore-user-config --ephemeral` 隔离测试。自定义模型渠道还需要现有进程配置，见[英文连接指南](/docs/connect/)。

## OpenCode

项目评测器读取已有 OpenCode 模型配置。它在独立目录启动客户端。凭证通过进程环境传递，正常配置保持不变。使用 `pnpm eval:cli` 运行已有任务。

## Cursor

Cursor 支持远程 MCP。根据[官方说明](https://cursor.com/docs/context/mcp)配置服务 URL 与认证头。线上 URL 同上。凭证只保存在本机私密配置中。Cursor 未纳入本项目的实机验收记录。

## Inspector

已验证 Inspector 2.16.0。

```sh
pnpm inspect --cli http://127.0.0.1:8787/mcp --method tools/list --quiet
```

远程 Inspector 配置使用本机私密文件。完整配置方式见[英文指南](/docs/connect/#hosted-invited-clients)。工具列表共 12 项。

## 买家确认

工具权限不代表买家批准。维护者使用 `pnpm review:create CHECKOUT_ID --remote` 签发独立审核链接。买家确认当前报价后，Agent 才能准备测试支付。
