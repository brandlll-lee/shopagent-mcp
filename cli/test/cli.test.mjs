import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { Readable } from "node:stream";
import test from "node:test";
import { buildRequest, ROUTES, run } from "../bin/shopagent.mjs";

const env = {
  SHOPAGENT_API_URL: "https://shop.example",
  SHOPAGENT_SESSION_TOKEN: "test-invitation",
};
const ok = () => Response.json({ ok: true, cart: {} });

test("each named command uses its documented operation", async () => {
  const cases = [
    [["search", "x"], "search_products"],
    [["search-batch", "--json", '{"queries":[]}'], "search_products_batch"],
    [["product", "p"], "get_product"],
    [["cart", "create"], "create_cart"],
    [["cart", "get", "c"], "get_cart"],
    [["cart", "set", "c", "v", "2", "--version", "1"], "set_cart_item"],
    [["cart", "quote", "c"], "quote_cart"],
    [["checkout", "c", "--json", "{}"], "create_checkout"],
    [["checkout", "get", "q"], "get_checkout"],
    [["checkout", "details", "q", "--json", "{}"], "set_checkout_details"],
    [["checkout", "payment", "q", "--json", "{}"], "prepare_payment"],
    [["order", "o"], "get_order"],
  ];
  for (const [args, operation] of cases) {
    await run(args, {
      env,
      fetcher: (url, options) => {
        assert.equal(options.method, ROUTES[operation].method);
        assert.equal(
          url.pathname,
          ROUTES[operation].path
            .replace(/:product/g, "p")
            .replace(/:cart_id/g, "c")
            .replace(/:variant_id/g, "v")
            .replace(/:checkout_id/g, "q")
            .replace(/:order_id/g, "o"),
        );
        return ok();
      },
    });
  }
});

test("installed operations match the current MCP operations", async () => {
  const source = await readFile(
    new URL("../../src/mcp/server.ts", import.meta.url),
    "utf8",
  );
  const names = [...source.matchAll(/registerTool\(\s*"([^"]+)"/g)].map(
    (m) => m[1],
  );
  assert.deepEqual(Object.keys(ROUTES).sort(), names.sort());
});

test("all twelve routes remove and encode path arguments", () => {
  for (const [name, route] of Object.entries(ROUTES)) {
    const input = Object.fromEntries(
      [...route.path.matchAll(/:([a-z_]+)/g)].map((m) => [m[1], "id / value"]),
    );
    const result = buildRequest(name, input);
    assert.equal(result.method, route.method);
    assert.equal(
      result.path,
      route.path.replace(/:([a-z_]+)/g, "id%20%2F%20value"),
    );
    assert.deepEqual(result.body, route.method === "GET" ? undefined : {});
  }
});

test("commands and generic call share route conversion", async () => {
  const seen = [];
  const fetcher = async (url, options) => {
    seen.push([url.toString(), options.method, options.body]);
    return ok();
  };
  await run(["cart", "set", "cart-1", "v-code", "2", "--version", "3"], {
    env,
    fetcher,
  });
  await run(
    [
      "call",
      "set_cart_item",
      "--json",
      JSON.stringify({
        cart_id: "cart-1",
        variant_id: "v-code",
        quantity: 2,
        version: 3,
      }),
    ],
    { env, fetcher },
  );
  assert.deepEqual(seen[0], seen[1]);
  assert.equal(seen[0][2], '{"quantity":2,"version":3}');
});

test("search scalar parsing preserves every current filter", async () => {
  let target;
  await run(
    [
      "search",
      "",
      "--brand",
      "A B",
      "--max-price",
      "1500",
      "--max-delivery-days",
      "4",
      "--in-stock",
      "true",
      "--sort",
      "unit_price",
      "--unit-basis",
      "ml",
      "--page",
      "2",
    ],
    {
      env,
      fetcher: async (url) => {
        target = url;
        return ok();
      },
    },
  );
  assert.equal(target.searchParams.get("brand"), "A B");
  assert.equal(target.searchParams.get("max_price"), "1500");
  assert.equal(target.searchParams.get("max_delivery_days"), "4");
  assert.equal(target.searchParams.get("unit_basis"), "ml");
});

test("invalid command, input and scalar syntax send zero requests", async () => {
  const cases = [
    ["search", "x", "--max-price", "2.2"],
    ["search", "x", "--page", "2x"],
    ["search", "x", "--in-stock", "yes"],
    ["search", "x", "--surprise", "x"],
    ["cart", "create", "extra"],
    ["call", "unknown", "--json", "{}"],
    ["cart", "create", "--json", "[]"],
    ["cart", "create", "--json", "{"],
    ["cart", "create", "--json", "{}", "--stdin"],
    ["checkout", "a", "--json", '{"cart_id":"b"}'],
    ["call", "get_cart", "--json", '{"cart_id":".."}'],
    ["call", "search_products", "--json", '{"q":{}}'],
  ];
  for (const args of cases)
    await assert.rejects(
      run(args, { env, fetcher: () => assert.fail("network called") }),
      (e) => e.result.error.code === "cli_input_error",
    );
});

test("JSON stream is bounded and supports UTF-8 stdin", async () => {
  const options = { env, stdin: Readable.from(['{"items":[]}']), fetcher: ok };
  assert.equal((await run(["cart", "create", "--stdin"], options)).ok, true);
  await assert.rejects(
    run(["cart", "create", "--stdin"], {
      ...options,
      stdin: Readable.from([" ".repeat(32769)]),
    }),
    /32 KiB/,
  );
});

test("local commands need no credential and never access network", async () => {
  for (const args of [["--help"], ["--version"], ["tools"]])
    assert.ok(await run(args, { env: {}, fetcher: () => assert.fail() }));
  await assert.rejects(
    run(["product", "a"], { env: {} }),
    (e) => e.result.error.code === "cli_configuration_error",
  );
});

test("origin checks reject credentials, paths, insecure and malformed origins", async () => {
  for (const origin of [
    "http://example.com",
    "https://a/b",
    "https://a?q=1",
    "https://a#x",
    "https://u:p@a",
    "file:///a",
  ]) {
    await assert.rejects(
      run(["product", "a"], {
        env: { ...env, SHOPAGENT_API_URL: origin },
        fetcher: () => assert.fail(),
      }),
      (e) => e.result.error.code === "cli_configuration_error",
    );
  }
});

test("transport preserves exact keys and sends only header authentication", async () => {
  await run(
    [
      "checkout",
      "c",
      "--json",
      '{"idempotency_key":" K ","version":3,"expected_total":15}',
    ],
    {
      env,
      fetcher: async (url, options) => {
        assert.equal(options.headers.Authorization, "Bearer test-invitation");
        assert.equal(options.redirect, "error");
        assert.deepEqual(JSON.parse(options.body), {
          idempotency_key: " K ",
          version: 3,
          expected_total: 15,
        });
        assert.ok(!url.toString().includes("invitation"));
        return ok();
      },
    },
  );
});

test("HTTP and business errors retain backend guidance", async () => {
  for (const status of [200, 409])
    await assert.rejects(
      run(["cart", "get", "c"], {
        env,
        fetcher: () =>
          Response.json(
            {
              ok: false,
              error: {
                code: "cart_changed",
                message: "Changed",
                guidance: "Read the cart",
              },
            },
            { status },
          ),
      }),
      (e) =>
        e.result.error.code === "cart_changed" &&
        e.result.status === status &&
        e.result.error.guidance === "Read the cart",
    );
  for (const value of ["<html>private upstream error</html>", '{"hello":true}'])
    await assert.rejects(
      run(["cart", "get", "c"], { env, fetcher: () => new Response(value) }),
      (e) =>
        e.result.error.code === "server_response_error" &&
        !JSON.stringify(e.result).includes("private upstream"),
    );
});

test("network failure is uncertain and never retries", async () => {
  let requests = 0;
  await assert.rejects(
    run(["cart", "create"], {
      env,
      fetcher: () => {
        requests++;
        throw new Error("secret-network-detail");
      },
    }),
    (e) =>
      e.result.error.code === "transport_uncertain" &&
      !e.message.includes("secret-network"),
  );
  assert.equal(requests, 1);
});

test("connection loss while reading the response remains uncertain", async () => {
  await assert.rejects(
    run(["cart", "create"], {
      env,
      fetcher: async () => ({
        ok: true,
        json: async () => {
          throw new TypeError("terminated");
        },
      }),
    }),
    (e) => e.result.error.code === "transport_uncertain",
  );
});

test("actual redirects never forward the invitation", async (t) => {
  let leaked = false;
  const other = createServer((_req, res) => {
    leaked = true;
    res.end("{}");
  }).listen(0, "127.0.0.1");
  await once(other, "listening");
  const first = createServer((_req, res) => {
    res.writeHead(302, {
      Location: `http://127.0.0.1:${other.address().port}/`,
    });
    res.end();
  }).listen(0, "127.0.0.1");
  await once(first, "listening");
  t.after(() => {
    first.close();
    other.close();
  });
  await assert.rejects(
    run(["cart", "create"], {
      env: {
        ...env,
        SHOPAGENT_API_URL: `http://127.0.0.1:${first.address().port}`,
      },
    }),
    (e) => e.result.error.code === "transport_uncertain",
  );
  assert.equal(leaked, false);
});

test("valid trace context is forwarded and invalid context omitted", async () => {
  for (const context of [
    "00-" + "1".repeat(32) + "-" + "2".repeat(16) + "-01",
    "invalid",
  ]) {
    await run(["cart", "create"], {
      env: { ...env, SHOPAGENT_TRACEPARENT: context },
      fetcher: (_url, options) => {
        assert.equal(
          options.headers.traceparent,
          context === "invalid" ? undefined : context,
        );
        return ok();
      },
    });
  }
});
