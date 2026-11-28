import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { publicationPlan } from "../src/catalog/publication.ts";
import { executeSql, importSql, operatorTarget } from "./operator-db.mjs";

const root = new URL("../", import.meta.url);
const source = JSON.parse(
  await readFile(new URL("data/extraction-source.json", root), "utf8"),
);
const saved = process.argv.includes("--release");
const target = await operatorTarget(
  process.argv.slice(2).filter((arg) => arg !== "--release"),
);
if (target.positional.length || (target.remote && !saved))
  throw new Error("Use catalog:release --remote for the hosted catalogue");
let bundle;
if (saved)
  bundle = JSON.parse(
    await readFile(new URL("data/catalog-release.json", root), "utf8"),
  );
else {
  const review = JSON.parse(
    await readFile(
      new URL(".local/spec10/publication-review.json", root),
      "utf8",
    ),
  );
  const current = JSON.parse(
    await readFile(new URL(".local/spec10/current-run.json", root), "utf8"),
  );
  const candidates = {};
  for (const record of source.records) {
    const result = JSON.parse(
      await readFile(resolve(current.directory, `${record.code}.json`), "utf8"),
    );
    candidates[record.code] = {
      kind: result.kind,
      candidate_digest: result.candidate_digest,
      source_digest: result.source_digest,
    };
  }
  bundle = { review, candidates };
}
const response = await executeSql(
  "SELECT id,price,stock FROM variants",
  target,
);
const plan = await publicationPlan({
  source,
  ...bundle,
  offers: response.flatMap((item) => item.results),
});
await importSql(plan.queries.join("\n"), target);
if (!saved)
  await writeFile(
    new URL("data/catalog-release.json", root),
    `${JSON.stringify(bundle, null, 2)}\n`,
  );
process.stdout.write(
  `${JSON.stringify({ published: source.records.length, release: plan.release, remote: target.remote })}\n`,
);
