import { createHash, randomBytes, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const token = randomBytes(32).toString("hex");
const session_id = randomUUID();
const hash = createHash("sha256").update(token).digest("hex");
const path = new URL(`../.local/session-${session_id}.sql`, import.meta.url);
await mkdir(new URL("../.local/", import.meta.url), { recursive: true });
await writeFile(
  path,
  `INSERT INTO sessions(id,token_digest) VALUES ('${session_id}','${hash}');\nINSERT INTO carts(session_id) VALUES ('${session_id}');\n`,
);
try {
  execFileSync(
    process.execPath,
    [
      fileURLToPath(
        new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url),
      ),
      "d1",
      "execute",
      "shopagent-catalog",
      "--local",
      "--file",
      fileURLToPath(path),
    ],
    { stdio: "pipe", cwd: fileURLToPath(new URL("../", import.meta.url)) },
  );
} finally {
  await unlink(path);
}
process.stdout.write(`${JSON.stringify({ session_id, token })}\n`);
