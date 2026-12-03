# 运行第一次搜索

使用 Node.js 22.23.4、pnpm 10.20.0 和 Python 3.11 或更新版本。

## 启动本地服务

```sh
git clone https://github.com/brandlll-lee/shopagent-mcp.git
cd shopagent-mcp
pnpm install --frozen-lockfile
pnpm db:setup
pnpm dev
```

保留服务窗口。在仓库根目录打开另一个终端。选择对应终端的命令，创建本地会话并搜索。凭证保存在当前终端的环境变量中，24 小时后失效。

```sh
export SHOPAGENT_API_URL=http://127.0.0.1:8787
export SHOPAGENT_SESSION_TOKEN="$(pnpm --silent session:create | node -pe 'JSON.parse(require("node:fs").readFileSync(0, "utf8")).token')"
pnpm cli search shampoo --max-price 1500 --in-stock true --max-delivery-days 4
```

PowerShell 的环境变量写法是：

```powershell
$env:SHOPAGENT_API_URL = 'http://127.0.0.1:8787'
$env:SHOPAGENT_SESSION_TOKEN = (pnpm --silent session:create | ConvertFrom-Json).token
pnpm cli search shampoo --max-price 1500 --in-stock true --max-delivery-days 4
```

读取结果中的 `products`。`price` 是每个销售包装的整数新币分。`quantity` 说明包装规格。`delivery` 是工作日范围。响应同时包含来源和分页信息。

## 使用线上服务

将 `SHOPAGENT_API_URL` 设为 `https://shopagent-mcp-demo.xlee33333.workers.dev`。通过本机环境传入 `SHOPAGENT_SESSION_TOKEN`。向维护者申请凭证，见[连接说明](./connect.md#operator-access)。

公开的[商品 feed](/products.json)与 [Agent 说明](/llms.txt)不需要凭证。远程业务调用需要凭证。
