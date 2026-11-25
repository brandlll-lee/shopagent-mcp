import { createHash, randomBytes, randomUUID } from "node:crypto";
import { executeSql, operatorTarget } from "./operator-db.mjs";

const target = await operatorTarget(process.argv.slice(2));
if (target.positional.length)
  throw new Error("Usage: pnpm session:create [--remote]");
const token = randomBytes(32).toString("hex");
const session_id = randomUUID();
const hash = createHash("sha256").update(token).digest("hex");
const expires_at = Math.floor(Date.now() / 1000) + 86400;
await executeSql(
  `INSERT INTO sessions(id,token_digest,expires_at) VALUES ('${session_id}','${hash}',${expires_at});\nINSERT INTO carts(session_id) VALUES ('${session_id}');`,
  target,
);
process.stdout.write(`${JSON.stringify({ session_id, token, expires_at })}\n`);
