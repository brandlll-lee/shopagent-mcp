import { readFileSync } from "node:fs";
import { z } from "zod";
import { buildRequest, ROUTES } from "../../cli/bin/shopagent.mjs";
import * as cart from "../../src/cart/contracts";
import * as catalog from "../../src/catalog/contracts";
import * as payment from "../../src/payment/contracts";

const contracts = new Map(
  Object.entries({ ...catalog, ...cart, ...payment }).filter(
    (entry): entry is [string, z.ZodType] => entry[1] instanceof z.ZodType,
  ),
);
const source = readFileSync("src/mcp/server.ts", "utf8");
const id = "00000000-0000-4000-8000-000000000001";
const details = {
  contact: {
    name: "Test Buyer",
    email: "buyer@example.com",
    phone: "+6580000000",
  },
  delivery: {
    address_line1: "Test address",
    postal_code: "123456",
    no_unit_number: true,
  },
};
const examples: Record<string, object> = {
  search_products: {
    q: "shampoo",
    max_price: 1500,
    in_stock: true,
    max_delivery_days: 4,
  },
  search_products_batch: {
    queries: [{ category: "shampoo", max_price: 1500, in_stock: true }],
  },
  get_product: { product: "OBF-0603084459384" },
  create_cart: { items: [{ variant_id: "v-0603084459384", quantity: 1 }] },
  get_cart: { cart_id: id },
  set_cart_item: {
    cart_id: id,
    version: 1,
    variant_id: "v-0603084459384",
    quantity: 2,
  },
  quote_cart: { cart_id: id },
  create_checkout: {
    cart_id: id,
    version: 1,
    expected_total: 790,
    idempotency_key: "checkout-example-1",
  },
  get_checkout: { checkout_id: id },
  set_checkout_details: { checkout_id: id, details_version: 0, details },
  prepare_payment: {
    checkout_id: id,
    details_version: 1,
    expected_total: 790,
    idempotency_key: "payment-example-1",
  },
  get_order: { order_id: id },
};
export const tools = [
  ...source.matchAll(
    /server\.registerTool\(\s*"([^"]+)",\s*\{([\s\S]*?)\n\s*\},\n\s*async/g,
  ),
].map((match) => {
  const name = match[1],
    block = match[2];
  const inputName = block.match(/inputSchema: (\w+)/)?.[1];
  const outputNames = block.match(/outputSchema: (\w+)\.or\((\w+)\)/);
  if (!inputName || !outputNames) throw Error(`Missing contract: ${name}`);
  const input = contracts.get(inputName);
  const success = contracts.get(outputNames[1]);
  const failure = contracts.get(outputNames[2]);
  if (!input || !success || !failure) throw Error(`Unknown contract: ${name}`);
  const output = success.or(failure);
  input.parse(examples[name]);
  const request = buildRequest(name, examples[name]);
  const body = JSON.stringify(examples[name], null, 2);
  const rest = `${request.method} ${request.path}\nAuthorization: Bearer $SHOPAGENT_SESSION_TOKEN${request.body ? `\nContent-Type: application/json\n\n${JSON.stringify(request.body, null, 2)}` : ""}`;
  return {
    name,
    description: block.match(/description:\s*"([^"]+)"/)?.[1] || name,
    input: z.toJSONSchema(input, { unrepresentable: "any" }),
    output: z.toJSONSchema(output, { unrepresentable: "any" }),
    response: failure.parse({
      ok: false,
      error: {
        code:
          name.startsWith("search_") || name === "get_product"
            ? "INVALID_INPUT"
            : "invalid_input",
        message: "The request parameters are invalid.",
        guidance: "Read the input schema and correct the request.",
      },
    }),
    examples: {
      MCP: JSON.stringify(
        {
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name, arguments: examples[name] },
        },
        null,
        2,
      ),
      REST: rest,
      CLI: `pnpm cli call ${name} --file .local/input.json\n\n${body}`,
    },
  };
});
if (tools.length !== 12 || tools.some((tool) => !ROUTES[tool.name]))
  throw Error("Tool registry must match all 12 CLI routes.");
