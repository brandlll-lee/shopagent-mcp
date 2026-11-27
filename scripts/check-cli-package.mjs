import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import {
  access,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
} from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const exec = promisify(execFile);
const root = fileURLToPath(new URL("../", import.meta.url));
const area = await mkdtemp(join(tmpdir(), "shopagent-cli-"));
const candidates = (process.env.PATH ?? "")
  .split(delimiter)
  .flatMap((dir) => [
    join(dir, "node_modules/npm/bin/npm-cli.js"),
    join(dir, "npm"),
  ]);
let npm;
for (const path of candidates) {
  try {
    await access(path);
    npm = await realpath(path);
    break;
  } catch {}
}
assert.ok(npm, "npm must be installed for the package smoke check.");
let server;
try {
  const npmCommand = process.env.npm_execpath?.endsWith("npm-cli.js")
    ? process.env.npm_execpath
    : npm;
  await exec(
    process.execPath,
    [npmCommand, "pack", "--pack-destination", area, "--ignore-scripts"],
    { cwd: join(root, "cli") },
  );
  const tarball = (await readdir(area)).find((name) => name.endsWith(".tgz"));
  await exec(
    process.execPath,
    [
      npmCommand,
      "install",
      "--prefix",
      join(area, "install"),
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--package-lock=false",
      join(area, tarball),
    ],
    { cwd: area },
  );
  const executable = join(
    area,
    "install/node_modules/@shopagent/cli/bin/shopagent.mjs",
  );
  const metadata = JSON.parse(
    await readFile(
      join(area, "install/node_modules/@shopagent/cli/package.json"),
      "utf8",
    ),
  );
  assert.equal(metadata.bin.shopagent, "bin/shopagent.mjs");
  assert.match(
    (await exec(process.execPath, [executable, "--help"], { cwd: area }))
      .stdout,
    /ShopAgent/,
  );
  assert.equal(
    (
      await exec(process.execPath, [executable, "--version"], { cwd: area })
    ).stdout.trim(),
    metadata.version,
  );
  server = createServer((request, response) => {
    assert.equal(request.headers.authorization, "Bearer package-fixture");
    response.setHeader("Content-Type", "application/json");
    response.end(JSON.stringify({ ok: true, products: [] }));
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const child = spawn(process.execPath, [executable, "search", "shampoo"], {
    cwd: area,
    env: {
      ...process.env,
      SHOPAGENT_API_URL: `http://127.0.0.1:${server.address().port}`,
      SHOPAGENT_SESSION_TOKEN: "package-fixture",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk;
  });
  const [code] = await once(child, "close");
  assert.equal(code, 0);
  assert.equal(JSON.parse(output).ok, true);
  process.stdout.write(
    "Packed CLI install, help, version and authenticated HTTP smoke passed.\n",
  );
} finally {
  if (server) server.close();
  assert.ok(area.startsWith(join(tmpdir(), "shopagent-cli-")));
  await rm(area, { recursive: true, force: true });
}
