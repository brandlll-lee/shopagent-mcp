import { createHash, randomBytes } from "node:crypto";
import { executeSql, operatorTarget } from "./operator-db.mjs";

const target = await operatorTarget(process.argv.slice(2));
const [id] = target.positional;
if (target.positional.length !== 1 || !/^[a-f0-9-]{36}$/.test(id ?? ""))
  throw new Error("Usage: pnpm review:create <checkout_id> [--remote]");
const token = randomBytes(32).toString("hex");
const hash = createHash("sha256").update(token).digest("hex");
const now = Math.floor(Date.now() / 1000);
const result = await executeSql(
  `INSERT INTO buyer_reviews(checkout_id,token_digest,snapshot_digest,expires_at,confirmed_at)
SELECT id,'${hash}',snapshot_digest,${now + 900},NULL FROM checkouts WHERE id='${id}' AND status='ACTIVE' AND details_version>0 AND expires_at>${now} AND NOT EXISTS(SELECT 1 FROM payment_orders p WHERE p.checkout_id=checkouts.id)
ON CONFLICT(checkout_id) DO UPDATE SET token_digest=excluded.token_digest,expires_at=excluded.expires_at WHERE buyer_reviews.confirmed_at IS NULL;
SELECT checkout_id FROM buyer_reviews WHERE checkout_id='${id}' AND token_digest='${hash}';`,
  target,
);
if (!result.at(-1)?.results?.length)
  throw new Error("The checkout has no payable quote or was already approved.");
process.stdout.write(
  `${JSON.stringify({ review_url: `${target.origin}/checkout/review/${id}#${token}`, expires_at: now + 900 })}\n`,
);
