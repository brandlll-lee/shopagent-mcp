import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { spawnSync } from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { operatorTarget } from "./operator-db.mjs";
import * as database from "./operator-db.mjs";

test("remote queries return rows and file imports accept progress output", async (t) => {
  const calls = [];
  t.mock.method(childProcess, "execFileSync", (_command, args) => {
    calls.push(args);
    return Buffer.from(
      args.includes("--command")
        ? '[{"success":true,"results":[{"id":"variant-1"}]}]'
        : '├ Checking if file needs uploading\n[{"success":true,"results":[]}]',
    );
  });
  syncBuiltinESMExports();
  t.after(() => {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  });
  const target = await operatorTarget(["--remote"]);
  const rows = await database.executeSql("SELECT id FROM variants", target);
  assert.equal(rows[0].results[0].id, "variant-1");
  await database.importSql("UPDATE variants SET stock=10", target);
  assert.ok(calls[0].includes("--command"));
  assert.ok(calls[1].includes("--file"));
  childProcess.execFileSync = () => {
    throw new Error("SQL import failed");
  };
  syncBuiltinESMExports();
  await assert.rejects(
    database.importSql("invalid SQL", target),
    /SQL import failed/,
  );
});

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
