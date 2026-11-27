import assert from "node:assert/strict";
import test from "node:test";
import { commandEnvironment, executeCommand } from "./cli-evaluator.mjs";

test("CLI child receives only approved environment values", () => {
  const values = commandEnvironment({
    PATH: "path",
    SHOPAGENT_API_URL: "http://127.0.0.1:8787",
    SHOPAGENT_SESSION_TOKEN: "fixture",
    SHOPAGENT_MODEL_API_KEY: "provider-private",
    STRIPE_SECRET_KEY: "payment-private",
    CLOUDFLARE_API_TOKEN: "deploy-private",
    NODE_OPTIONS: "--inspect",
  });
  assert.deepEqual(Object.keys(values).sort(), [
    "PATH",
    "SHOPAGENT_API_URL",
    "SHOPAGENT_SESSION_TOKEN",
  ]);
});
test("CLI bridge executes real commands and retains failures", async () => {
  assert.match(
    (await executeCommand({ args: ["--help"] }, {})).stdout,
    /ShopAgent shopping CLI/,
  );
  const failed = await executeCommand({ args: ["not-a-command"] }, {});
  assert.equal(failed.exit_code, 1);
  assert.equal(JSON.parse(failed.stderr).error.code, "cli_input_error");
});
test("CLI bridge rejects file, origin and shell escape attempts", async () => {
  for (const args of [
    ["search", "x", "--url", "https://example.org"],
    ["cart", "create", "--file=x"],
    ["--token=x"],
  ])
    await assert.rejects(executeCommand({ args }, {}));
  assert.equal(
    (await executeCommand({ args: ["search; calc.exe"] }, {})).exit_code,
    1,
  );
});
