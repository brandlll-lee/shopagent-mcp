# Run your first search

Use Node.js 22.23.4, pnpm 10.20.0, and Python 3.11 or later. Run these commands from the repository root.

## Start locally

```sh
git clone https://github.com/brandlll-lee/shopagent-mcp.git
cd shopagent-mcp
pnpm install --frozen-lockfile
pnpm db:setup
pnpm dev
```

Keep the server running. Open another terminal in the repository root. Use the block for your shell to create a local session and run the search. The token stays in the terminal environment and expires after 24 hours.

```sh
export SHOPAGENT_API_URL=http://127.0.0.1:8787
export SHOPAGENT_SESSION_TOKEN="$(pnpm --silent session:create | node -pe 'JSON.parse(require("node:fs").readFileSync(0, "utf8")).token')"
pnpm cli search shampoo --max-price 1500 --in-stock true --max-delivery-days 4
```

In PowerShell, use:

```powershell
$env:SHOPAGENT_API_URL = 'http://127.0.0.1:8787'
$env:SHOPAGENT_SESSION_TOKEN = (pnpm --silent session:create | ConvertFrom-Json).token
pnpm cli search shampoo --max-price 1500 --in-stock true --max-delivery-days 4
```

Read `products` in the JSON response. `price` is integer SGD cents for one sales package. `quantity` describes that package. `delivery` gives a range in working days. The response also contains source attribution and pagination.

## Use the hosted service

The service origin is `https://shopagent-mcp-demo.xlee33333.workers.dev`. Set `SHOPAGENT_API_URL` to this origin and supply `SHOPAGENT_SESSION_TOKEN` through your local environment. Obtain the token from the operator. Follow [operator access](./clients.md#operator-access).

The public [product feed](/products.json) and [Agent instructions](/llms.txt) need no token. Remote business calls do.

## Next step

[Connect an agent](./clients.md) to use MCP. Read [the shopping flow](./agent-guide.md) before making a cart or checkout. This first search changes no purchase state.
