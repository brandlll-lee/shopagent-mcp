import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { operatorTarget } from "./operator-db.mjs";

test("operator targets use separate databases and remote HTTPS", async () => {
  const local = await operatorTarget([]);
  const remote = await operatorTarget(["checkout-id", "--remote"]);
  assert.equal(local.remote, false);
  assert.equal(local.origin, "http://127.0.0.1:8787");
  assert.equal(remote.remote, true);
  assert.notEqual(local.database, remote.database);
  assert.equal(new URL(remote.origin).protocol, "https:");
  assert.deepEqual(remote.positional, ["checkout-id"]);
  await assert.rejects(operatorTarget(["--production"]));
});

test("operator commands reject invalid actions before database access", () => {
  for (const [script, args] of [
    ["session-setup.mjs", ["unexpected"]],
    ["session-revoke.mjs", ["invalid-id", "--remote"]],
    ["review-setup.mjs", ["invalid-id", "--remote"]],
  ]) {
    const result = spawnSync(
      process.execPath,
      [fileURLToPath(new URL(script, import.meta.url)), ...args],
      { encoding: "utf8" },
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Usage:/);
  }
});
