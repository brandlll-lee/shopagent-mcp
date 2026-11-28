import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export async function operatorTarget(args) {
  const remote = args.includes("--remote");
  const positional = args.filter((arg) => arg !== "--remote");
  if (positional.some((arg) => arg.startsWith("--")))
    throw new Error("Use --remote to select the hosted demo.");
  const config = remote ? "wrangler.demo.jsonc" : "wrangler.jsonc";
  const value = JSON.parse(
    await readFile(new URL(`../${config}`, import.meta.url), "utf8"),
  );
  const origin = remote ? value.vars.APP_URL : "http://127.0.0.1:8787";
  if (
    remote &&
    (new URL(origin).origin !== origin || !origin.startsWith("https://"))
  )
    throw new Error(
      "The demo configuration must contain an HTTPS application origin.",
    );
  return {
    remote,
    positional,
    config,
    database: value.d1_databases[0].database_name,
    origin,
  };
}

export async function executeSql(sql, target) {
  return JSON.parse(await runSql(sql, target, false));
}

export async function importSql(sql, target) {
  await runSql(sql, target, true);
}

async function runSql(sql, target, importFile) {
  const path = new URL(
    `../.local/operator-${randomUUID()}.sql`,
    import.meta.url,
  );
  await mkdir(new URL("../.local/", import.meta.url), { recursive: true });
  await writeFile(path, sql, { mode: 0o600 });
  try {
    return execFileSync(
      process.execPath,
      [
        fileURLToPath(
          new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url),
        ),
        "d1",
        "execute",
        target.database,
        "--config",
        target.config,
        target.remote ? "--remote" : "--local",
        ...(target.remote && !importFile
          ? ["--command", sql]
          : ["--file", fileURLToPath(path)]),
        ...(!target.remote && process.env.SHOPAGENT_LOCAL_STATE
          ? ["--persist-to", process.env.SHOPAGENT_LOCAL_STATE]
          : []),
        "--json",
      ],
      { stdio: "pipe", cwd: fileURLToPath(new URL("../", import.meta.url)) },
    ).toString();
  } finally {
    await unlink(path);
  }
}
