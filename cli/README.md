# ShopAgent CLI

A small Node.js client for the ShopAgent REST API. It uses the same backend as MCP. Requires Node.js 22.23.4 or later in the 22 series.

From the repository, run `pnpm cli --help`. Run `pnpm test:cli` and `pnpm test:cli-package` to check the command and packed installation. Full usage is in [the CLI guide](https://github.com/brandlll-lee/shopagent-mcp/blob/main/docs/cli.md).

Set `SHOPAGENT_SESSION_TOKEN` privately. Set `SHOPAGENT_API_URL` for local use; otherwise the hosted demo is selected. The token is sent only in the Authorization header. Output can contain buyer details and private payment links. Keep it private.

The package is private and has no npm runtime dependencies. Offers are simulated. Payments use Stripe Sandbox. The CLI cannot approve for a buyer or submit payment.
