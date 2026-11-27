import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { appendFile, readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { HELP } from "../cli/bin/shopagent.mjs";

export const commandSchema = z.strictObject({
  args: z.array(z.string().max(32768)).min(1).max(50),
  stdin: z.string().max(32768).optional(),
});

export function commandEnvironment(environment, parent) {
  const clean = {};
  for (const key of [
    "SystemRoot",
    "WINDIR",
    "TEMP",
    "TMP",
    "PATH",
    "Path",
    "HOME",
    "USERPROFILE",
  ])
    if (environment[key]) clean[key] = environment[key];
  clean.SHOPAGENT_API_URL = environment.SHOPAGENT_API_URL;
  clean.SHOPAGENT_SESSION_TOKEN = environment.SHOPAGENT_SESSION_TOKEN;
  if (parent)
    clean.SHOPAGENT_TRACEPARENT = `00-${parent.trace_id}-${parent.span_id}-01`;
  return clean;
}

export async function executeCommand(input, environment = process.env) {
  const parsed = commandSchema.parse(input);
  if (parsed.args.some((arg) => /^(--(?:file|url|token))(?:=|$)/.test(arg)))
    throw new Error(
      "Use the fixed evaluation origin and inline JSON or stdin.",
    );
  const context = environment.SHOPAGENT_CLI_CONTEXT
    ? JSON.parse(await readFile(environment.SHOPAGENT_CLI_CONTEXT, "utf8"))
    : null;
  const record = context
    ? {
        event: "span",
        name: "cli.command",
        component: "cli",
        kind: "client",
        trace_id: context.trace_id,
        span_id: randomUUID().replaceAll("-", "").slice(0, 16),
        parent_span_id: context.span_id,
        started_at: new Date().toISOString(),
        attributes: {},
        links: [],
      }
    : null;
  const started = performance.now();
  const result = await new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [
        fileURLToPath(new URL("../cli/bin/shopagent.mjs", import.meta.url)),
        ...parsed.args,
      ],
      {
        shell: false,
        windowsHide: true,
        env: commandEnvironment(environment, record),
        stdio: ["pipe", "pipe", "pipe"],
        timeout: 65000,
      },
    );
    let stdout = "",
      stderr = "";
    child.stdout.setEncoding("utf8").on("data", (data) => {
      stdout += data;
    });
    child.stderr.setEncoding("utf8").on("data", (data) => {
      stderr += data;
    });
    child.on("error", reject);
    child.on("close", (code) =>
      resolve({ stdout, stderr, exit_code: code ?? 1 }),
    );
    child.stdin.on("error", () => {});
    child.stdin.end(parsed.stdin ?? "");
  });
  if (record) {
    Object.assign(record, {
      ended_at: new Date().toISOString(),
      duration_ms: performance.now() - started,
      outcome: result.exit_code === 0 ? "success" : "error",
    });
    await appendFile(
      environment.SHOPAGENT_CLI_LOG,
      `${JSON.stringify(record)}\n`,
    );
  }
  return result;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  serveStdio(() => {
    const server = new McpServer({
      name: "shopagent-cli-evaluator",
      version: "0.9.0",
    });
    server.registerTool(
      "run_shopagent_cli",
      {
        description: `Execute the ShopAgent CLI. Supply args as separate argument strings, not a shell command. No shell or file access. Credentials and origin are provided privately. Nonzero exit means inspect stderr.\n${HELP}`,
        inputSchema: commandSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: true,
        },
      },
      async (input) => {
        const result = await executeCommand(input);
        return {
          content: [{ type: "text", text: JSON.stringify(result) }],
          structuredContent: result,
        };
      },
    );
    return server;
  });
}
