# ShopAgent 文档

让 AI Agent 搜索商品、管理购物车、创建结账单并使用 Stripe Sandbox 支付。MCP、REST 和 CLI 共用业务函数与数据库。

## 开始使用

- [运行第一次搜索](./quickstart.md)
- [连接 Agent](./connect.md)
- [使用 CLI](./cli.md)
- [工具参考](./tools.md)

## 购物流程

[完成测试购买](./shopping.md)说明版本校验、重试、买家确认与支付状态。付款链接不代表已付款。

## 数据与运行

- [商品数据](./catalogue.md)
- [提取和审核商品](./product-extraction.md)
- [追踪一次请求](./tracing.md)
- [评测 Agent](./evaluations.md)
- [部署服务](./deployment.md)
- [排查错误](./troubleshooting.md)

商品事实来自 Open Beauty Facts。价格、库存和配送是模拟数据。支付使用 Stripe Sandbox。
