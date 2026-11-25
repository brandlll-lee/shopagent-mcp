import { executeSql, operatorTarget } from "./operator-db.mjs";

const target = await operatorTarget(process.argv.slice(2));
const [id] = target.positional;
if (target.positional.length !== 1 || !/^[a-f0-9-]{36}$/.test(id ?? ""))
  throw new Error("Usage: pnpm session:revoke <session_id> [--remote]");
const result = await executeSql(
  `UPDATE sessions SET revoked_at=COALESCE(revoked_at,unixepoch()) WHERE id='${id}';
SELECT id FROM sessions WHERE id='${id}' AND revoked_at IS NOT NULL;`,
  target,
);
process.stdout.write(
  `${JSON.stringify({ session_id: id, revoked: result.at(-1)?.results?.length === 1 })}\n`,
);
