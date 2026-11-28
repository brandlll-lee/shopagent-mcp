# ShopAgent documentation

Connect an AI agent to product search, carts, checkout, and Stripe Sandbox payments. MCP, REST, and CLI use the same business services and database.

## Start here

- [Run your first search](./quickstart.md): start the service and read a product.
- [Connect an agent](./clients.md): configure MCP access.
- [Use the CLI](./cli.md): call the service from a terminal.
- [Tool reference](./tools.md): read arguments, results, and errors.

## Follow a purchase

[Complete a test purchase](./agent-guide.md) explains cart versions, checkout replay, independent buyer approval, and payment status. A payment link is not proof of payment.

## Inspect the system

- [Product data](../data/README.md)
- [Extract and review products](./product-extraction.md)
- [Trace a request](./tracing.md)
- [Evaluate an agent](./evaluations.md)
- [Deploy the service](./deployment.md)
- [Resolve an error](./troubleshooting.md)

Product facts come from Open Beauty Facts. Prices, stock, and delivery are simulated. Payments use Stripe Sandbox.
