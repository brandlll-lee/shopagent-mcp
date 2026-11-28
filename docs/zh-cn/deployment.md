# 部署服务

官网、静态文档、MCP 与 REST 共用一个 Cloudflare Worker。D1 保存业务状态。

## 本地验证

```sh
pnpm install --frozen-lockfile
pnpm db:setup
pnpm check
pnpm build
```

`pnpm site:build` 生成静态页面。`pnpm dev` 从本地 Worker 提供页面与接口。

## 配置凭证

将 Stripe Sandbox 密钥保存在私密 `.dev.vars` 或 Cloudflare Secrets。生产部署使用单独的 Webhook 签名密钥。不要提交这些值。

GitHub Actions 使用仓库的 `CLOUDFLARE_API_TOKEN` Secret。该令牌需要 Worker 与 D1 的部署权限。官网不接收或存储这些凭证。

## 部署

```sh
pnpm site:build
pnpm exec wrangler deploy --config wrangler.demo.jsonc
```

主分支 CI 先运行测试与构建，再执行数据库迁移、发布审核商品并部署。部署后检查公开页面、商品 feed、MCP 鉴权、购物车锁和结账重试。完整运维步骤见[英文部署指南](/docs/deployment/)。

线上地址是 `https://shopagent-mcp-demo.xlee33333.workers.dev`。`/` 是官网，`/docs/` 是英文文档，`/zh-cn/docs/` 是中文文档，`/mcp` 是原 MCP 服务。

## 费用与边界

部署不要求购买自定义域名。Cloudflare 配额取决于账户方案。监控 Worker、D1 与模型用量。超额或升级前由账户所有者决定。
