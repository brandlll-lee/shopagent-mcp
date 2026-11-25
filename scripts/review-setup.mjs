import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const id = process.argv[2];
if (!/^[a-f0-9-]{36}$/.test(id ?? ""))
  throw new Error("Pass the checkout UUID: pnpm review:create <checkout_id>");
const token = randomBytes(32).toString("hex");
const hash = createHash("sha256").update(token).digest("hex");
const now = Math.floor(Date.now() / 1000);
const path = new URL(`../.local/review-${id}.sql`, import.meta.url);
await mkdir(new URL("../.local/", import.meta.url), { recursive: true });
await writeFile(
  path,
  `INSERT INTO buyer_reviews(checkout_id,token_digest,snapshot_digest,expires_at,confirmed_at)
SELECT id,'${hash}',snapshot_digest,${now + 900},NULL FROM checkouts WHERE id='${id}' AND json_extract(snapshot,'$.payment_quote') IS NOT NULL
ON CONFLICT(checkout_id) DO UPDATE SET token_digest=excluded.token_digest,expires_at=excluded.expires_at WHERE buyer_reviews.confirmed_at IS NULL;
SELECT checkout_id FROM buyer_reviews WHERE checkout_id='${id}' AND token_digest='${hash}';`,
);
try {
  const result = JSON.parse(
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
        "--json",
      ],
      { stdio: "pipe", cwd: fileURLToPath(new URL("../", import.meta.url)) },
    ).toString(),
  );
  if (!result.at(-1)?.results?.length)
    throw new Error(
      "The checkout has no payable quote or was already approved.",
    );
} finally {
  await unlink(path);
}
process.stdout.write(
  `${JSON.stringify({ review_url: `http://127.0.0.1:8787/checkout/review/${id}#${token}`, expires_at: now + 900 })}\n`,
);
