#!/usr/bin/env node
import { createReadStream, realpathSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export const ROUTES = {
  search_products: { method: "GET", path: "/agent/v1/products" },
  search_products_batch: { method: "POST", path: "/agent/v1/products/batch" },
  get_product: { method: "GET", path: "/agent/v1/products/:product" },
  create_cart: { method: "POST", path: "/agent/v1/carts" },
  get_cart: { method: "GET", path: "/agent/v1/carts/:cart_id" },
  set_cart_item: {
    method: "PUT",
    path: "/agent/v1/carts/:cart_id/items/:variant_id",
  },
  quote_cart: { method: "GET", path: "/agent/v1/carts/:cart_id/quote" },
  create_checkout: {
    method: "POST",
    path: "/agent/v1/carts/:cart_id/checkout",
  },
  get_checkout: { method: "GET", path: "/agent/v1/checkouts/:checkout_id" },
  set_checkout_details: {
    method: "PUT",
    path: "/agent/v1/checkouts/:checkout_id/details",
  },
  prepare_payment: {
    method: "POST",
    path: "/agent/v1/checkouts/:checkout_id/payment",
  },
  get_order: { method: "GET", path: "/agent/v1/orders/:order_id" },
};

export const HELP = `ShopAgent shopping CLI. Money is integer SGD cents; quantity counts sales packages.
  shopagent tools
  shopagent search <query> [--brand X --category X --purpose X --ingredient X]
    [--min-price N --max-price N --in-stock true|false --max-delivery-days N]
    [--sort relevance|price|price_desc|unit_price --unit-basis ml|g|piece --page N --limit N]
  shopagent search-batch --file input.json
  shopagent product <product-id-or-slug-or-sku>
  shopagent cart create [--file input.json]
  shopagent cart get <cart-id>
  shopagent cart set <cart-id> <variant-id> <quantity> --version N
  shopagent cart quote <cart-id>
  shopagent checkout <cart-id> --file input.json
  shopagent checkout get <checkout-id>
  shopagent checkout details <checkout-id> --file input.json
  shopagent checkout payment <checkout-id> --file input.json
  shopagent order <order-id>
  shopagent call <operation> --file input.json
JSON inputs also accept --json <object> or --stdin. Choose exactly one source.
Set SHOPAGENT_SESSION_TOKEN privately. SHOPAGENT_API_URL or --url selects a trusted origin.
The default origin is https://shopagent-mcp-demo.xlee33333.workers.dev.
Cart reads/edits return merchandise subtotal, not payable total. Use cart quote before reporting a delivered total.
Checkout input: version, expected_total, idempotency_key, optional details {contact,delivery}.
A price-stale active draft can be replaced on the same cart with a new key and current quote.
Products, package counts, stock and delivery must match. Saved details are retained; supplied details must match.
Replacement revokes the old approval. Present the new checkout and obtain independent buyer approval.
Payment input: details_version, expected_total, idempotency_key. Independent buyer review is required.
Use current versions. Keep the exact input and action key after an uncertain response.
cart create is not idempotent. Read an existing cart/checkout before making another purchase.
Output can contain private buyer data and payment links. Keep it private.
Offers are simulated. Payment links are unpaid Stripe Sandbox sessions. Only get_order PAID confirms payment.
`;

function failure(code, message, guidance = "Run --help for supported input.") {
  return Object.assign(new Error(message), {
    result: { ok: false, error: { code, message, guidance } },
  });
}
const inputError = (message) => failure("cli_input_error", message);
const uncertain = () =>
  failure(
    "transport_uncertain",
    "The response is unavailable. Completion is unknown.",
    "Read the resource or retry the exact input and action key. Do not assume rollback.",
  );

function object(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function integer(value) {
  if (!/^-?\d+$/.test(value ?? "") || !Number.isSafeInteger(Number(value)))
    throw inputError("Use a complete safe integer.");
  return Number(value);
}

async function jsonInput(options, stdin, optional = false) {
  const sources = ["json", "file", "stdin"].filter((key) =>
    Object.hasOwn(options, key),
  );
  if (sources.length === 0 && optional) return {};
  if (sources.length !== 1) throw inputError("Choose one JSON input source.");
  let text;
  if (sources[0] === "json") text = options.json;
  else {
    const stream =
      sources[0] === "file" ? createReadStream(options.file) : stdin;
    let size = 0;
    const chunks = [];
    try {
      for await (const chunk of stream) {
        const bytes = Buffer.from(chunk);
        size += bytes.length;
        if (size > 32768) throw inputError("JSON input exceeds 32 KiB.");
        chunks.push(bytes);
      }
    } catch (error) {
      if (error.result) throw error;
      throw inputError("Cannot read JSON input.");
    }
    text = Buffer.concat(chunks).toString("utf8");
  }
  if (Buffer.byteLength(text) > 32768)
    throw inputError("JSON input exceeds 32 KiB.");
  try {
    const value = JSON.parse(text);
    if (!object(value)) throw inputError("JSON input must be an object.");
    return value;
  } catch (error) {
    if (error.result) throw error;
    throw inputError("Malformed JSON input.");
  }
}

function parse(argv) {
  const positional = [],
    options = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) positional.push(arg);
    else {
      const key = arg.slice(2);
      if (Object.hasOwn(options, key)) throw inputError("Repeated option.");
      if (
        ["help", "stdin"].includes(key) ||
        (key === "version" && argv.length === 1)
      )
        options[key] = true;
      else {
        if (argv[i + 1] === undefined || argv[i + 1].startsWith("--"))
          throw inputError("Missing option value.");
        options[key] = argv[++i];
      }
    }
  }
  return { positional, options };
}

export function buildRequest(name, input) {
  if (!Object.hasOwn(ROUTES, name)) throw inputError("Unknown operation.");
  const route = ROUTES[name],
    rest = { ...input };
  const path = route.path.replace(/:([a-z_]+)/g, (_match, key) => {
    const value = rest[key];
    if (typeof value !== "string" || !value || value === "." || value === "..")
      throw inputError(`Supply a valid ${key}.`);
    delete rest[key];
    return encodeURIComponent(value);
  });
  const query = new URLSearchParams();
  if (route.method === "GET")
    for (const [key, value] of Object.entries(rest)) {
      if (
        !["string", "boolean", "number"].includes(typeof value) ||
        (typeof value === "number" && !Number.isFinite(value))
      )
        throw inputError("Query values must be scalar.");
      query.set(key, String(value));
    }
  return {
    method: route.method,
    path: path + (query.size ? `?${query}` : ""),
    body: route.method === "GET" ? undefined : rest,
  };
}

export async function run(
  argv,
  { env = process.env, stdin = process.stdin, fetcher = fetch } = {},
) {
  const { positional: p, options: o } = parse(argv);
  let name,
    args,
    count,
    allowed = ["url"];
  const json = ["json", "file", "stdin"];
  const exact = () => {
    if (
      p.length !== count ||
      Object.keys(o).some((key) => !allowed.includes(key))
    )
      throw inputError("Unexpected command arguments or options.");
  };
  if (o.help || (o.version && p.length === 0)) {
    count = 0;
    allowed = [o.help ? "help" : "version"];
    exact();
    return {
      text: o.help
        ? HELP
        : JSON.parse(
            await readFile(new URL("../package.json", import.meta.url), "utf8"),
          ).version + "\n",
    };
  }
  if (p[0] === "tools") {
    count = 1;
    allowed = [];
    exact();
    return {
      source: "installed_cli",
      version: JSON.parse(
        await readFile(new URL("../package.json", import.meta.url), "utf8"),
      ).version,
      operations: ROUTES,
    };
  }
  if (p[0] === "search") {
    count = 2;
    name = "search_products";
    const strings = [
      "brand",
      "category",
      "purpose",
      "ingredient",
      "sort",
      "unit-basis",
    ];
    const numbers = [
      "min-price",
      "max-price",
      "max-delivery-days",
      "page",
      "limit",
    ];
    allowed.push(...strings, ...numbers, "in-stock");
    exact();
    args = { q: p[1] };
    for (const key of strings)
      if (key in o) args[key.replaceAll("-", "_")] = o[key];
    for (const key of numbers)
      if (key in o) args[key.replaceAll("-", "_")] = integer(o[key]);
    if ("in-stock" in o) {
      if (!["true", "false"].includes(o["in-stock"]))
        throw inputError("--in-stock must be true or false.");
      args.in_stock = o["in-stock"] === "true";
    }
  } else if (p[0] === "product" || p[0] === "order") {
    count = 2;
    exact();
    name = p[0] === "product" ? "get_product" : "get_order";
    args = { [p[0] === "product" ? "product" : "order_id"]: p[1] };
  } else if (p[0] === "cart" && ["get", "quote", "set"].includes(p[1])) {
    count = p[1] === "set" ? 5 : 3;
    if (p[1] === "set") allowed.push("version");
    exact();
    name = { get: "get_cart", quote: "quote_cart", set: "set_cart_item" }[p[1]];
    args = { cart_id: p[2] };
    if (p[1] === "set")
      Object.assign(args, {
        variant_id: p[3],
        quantity: integer(p[4]),
        version: integer(o.version),
      });
  } else {
    allowed.push(...json);
    if (p[0] === "call") {
      count = 2;
      name = p[1];
    } else if (p[0] === "search-batch") {
      count = 1;
      name = "search_products_batch";
    } else if (p[0] === "cart" && p[1] === "create") {
      count = 2;
      name = "create_cart";
    } else if (p[0] === "checkout") {
      if (["get", "details", "payment"].includes(p[1])) {
        count = 3;
        name = {
          get: "get_checkout",
          details: "set_checkout_details",
          payment: "prepare_payment",
        }[p[1]];
        if (p[1] === "get") allowed = ["url"];
      } else {
        count = 2;
        name = "create_checkout";
      }
    } else throw inputError("Unknown command.");
    exact();
    args =
      name === "get_checkout" && p[0] !== "call"
        ? {}
        : await jsonInput(o, stdin, name === "create_cart" && p[0] === "cart");
    if (p[0] === "checkout") {
      const key = name === "create_checkout" ? "cart_id" : "checkout_id",
        id = p[count - 1];
      if (key in args && args[key] !== id)
        throw inputError(`Conflicting ${key}.`);
      args[key] = id;
    }
  }
  const request = buildRequest(name, args);
  let origin;
  try {
    origin = new URL(
      o.url ??
        env.SHOPAGENT_API_URL ??
        "https://shopagent-mcp-demo.xlee33333.workers.dev",
    );
    if (
      origin.username ||
      origin.password ||
      origin.search ||
      origin.hash ||
      origin.pathname !== "/" ||
      !(
        origin.protocol === "https:" ||
        (origin.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname))
      )
    )
      throw Error();
  } catch {
    throw failure(
      "cli_configuration_error",
      "Use a trusted HTTPS origin or a loopback HTTP origin.",
    );
  }
  const token = env.SHOPAGENT_SESSION_TOKEN;
  if (!token || /[\r\n]/.test(token))
    throw failure(
      "cli_configuration_error",
      "Set SHOPAGENT_SESSION_TOKEN privately.",
    );
  const headers = {
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
  };
  if (request.body) headers["Content-Type"] = "application/json";
  const parent = env.SHOPAGENT_TRACEPARENT;
  if (
    /^00-(?!0{32}-)[a-f0-9]{32}-(?!0{16}-)[a-f0-9]{16}-[a-f0-9]{2}$/.test(
      parent ?? "",
    )
  )
    headers.traceparent = parent;
  let response;
  try {
    response = await fetcher(new URL(request.path, origin), {
      method: request.method,
      headers,
      body: request.body ? JSON.stringify(request.body) : undefined,
      redirect: "error",
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw uncertain();
  }
  let result;
  try {
    result = await response.json();
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw uncertain();
    throw failure("server_response_error", "The server returned invalid JSON.");
  }
  if (
    !object(result) ||
    typeof result.ok !== "boolean" ||
    (!result.ok &&
      (!object(result.error) ||
        typeof result.error.code !== "string" ||
        typeof result.error.message !== "string"))
  )
    throw failure(
      "server_response_error",
      "The server returned an invalid result envelope.",
    );
  if (!response.ok || !result.ok) {
    if (result.ok)
      throw failure(
        "server_response_error",
        "The server returned an inconsistent HTTP result.",
      );
    throw Object.assign(new Error(result.error.message), {
      result: { ...result, status: response.status },
    });
  }
  return result;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  try {
    const result = await run(process.argv.slice(2));
    process.stdout.write(result.text ?? `${JSON.stringify(result)}\n`);
  } catch (error) {
    process.stderr.write(
      `${JSON.stringify(error.result ?? failure("cli_input_error", "Cannot process this command.").result)}\n`,
    );
    process.exitCode = 1;
  }
}
