import { readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { stripTypeScriptTypes } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { hash } from "./extract-catalog.mjs";
import { validateReview } from "../src/catalog/publication.ts";
import { normalizeQuantity } from "../src/catalog/normalize.ts";

const FIELDS = [
  "package",
  "category",
  "purpose",
  "ingredients_text",
  "variant_attributes",
  "claims",
];
const canonical = (value) => {
  if (typeof value === "string")
    return value.normalize("NFC").trim().toLowerCase();
  if (Array.isArray(value))
    return value
      .map(canonical)
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonical(value[key])]),
    );
  return value ?? null;
};
const equal = (left, right) =>
  JSON.stringify(canonical(left)) === JSON.stringify(canonical(right));
const known = (value) =>
  value !== null &&
  value !== undefined &&
  (!Array.isArray(value) || value.length > 0);

export function scoreFields(entries, fields = FIELDS) {
  const totals = Object.fromEntries(
    fields.map((field) => [
      field,
      {
        correct: 0,
        records: entries.length,
        predicted_known: 0,
        reference_known: 0,
        correct_known: 0,
        reference_unknown: 0,
        correct_unknown: 0,
      },
    ]),
  );
  const records = entries.map(({ code, reference, candidate }) => {
    const results = {};
    for (const field of fields) {
      const expected = reference[field];
      const actual = candidate?.[field];
      const matched = candidate !== null && equal(expected, actual);
      const count = totals[field];
      count.correct += Number(matched);
      count.predicted_known += Number(known(actual));
      count.reference_known += Number(known(expected));
      count.correct_known += Number(matched && known(expected));
      count.reference_unknown += Number(!known(expected));
      count.correct_unknown += Number(matched && !known(expected));
      results[field] = matched;
    }
    return {
      code,
      correct: Object.values(results).every(Boolean),
      fields: results,
    };
  });
  return {
    records: entries.length,
    exact_records: records.filter((record) => record.correct).length,
    fields: totals,
    details: records,
  };
}

export async function evaluateExtraction({
  dataset,
  reference,
  run,
  readResult,
  legacyNormalize,
}) {
  await validateReview(dataset, reference);
  const labels = new Map(
    reference.records.map((record) => [record.code, record.value]),
  );
  const results = await Promise.all(dataset.records.map(readResult));
  const report = {
    run,
    review_method: [
      ...new Set(reference.records.map((record) => record.review_method)),
    ],
    independent_human_review: reference.records.every(
      (record) => record.review_method === "human",
    ),
    splits: {},
  };
  for (const split of ["development", "holdout"]) {
    const indices = dataset.records.flatMap((record, index) =>
      record.split === split ? [index] : [],
    );
    const entries = (getCandidate) =>
      indices.map((index) => ({
        code: dataset.records[index].code,
        reference: labels.get(dataset.records[index].code),
        candidate: getCandidate(dataset.records[index], results[index]),
      }));
    const completed = indices.filter(
      (index) => results[index]?.kind === "completed",
    );
    const attempts = indices.flatMap((index) => results[index]?.attempts ?? []);
    const legacy = entries((record) => {
      const quantity = legacyNormalize(record.quantity);
      return {
        package: quantity
          ? {
              size: { value: quantity.per_unit, unit: quantity.basis },
              pack_quantity: quantity.pack_count,
            }
          : null,
      };
    });
    const parser = entries((record) => {
      const quantity = normalizeQuantity(record.quantity);
      return {
        package: quantity
          ? { size: quantity.size, pack_quantity: quantity.pack_quantity }
          : null,
      };
    });
    report.splits[split] = {
      first: scoreFields(
        entries((_record, result) =>
          result?.attempts[0]?.outcome === "valid"
            ? result.attempts[0].input
            : null,
        ),
      ),
      final: scoreFields(
        entries((_record, result) =>
          result?.kind === "completed" ? result.candidate : null,
        ),
      ),
      original_parser: scoreFields(legacy, ["package"]),
      corrected_parser: scoreFields(parser, ["package"]),
      completed: completed.length,
      attempted_records: indices.filter((index) => results[index]).length,
      corrected_records: completed.filter(
        (index) => results[index].attempts.length > 1,
      ).length,
      api_requests: attempts.length,
      duration_ms: attempts.reduce(
        (total, attempt) => total + attempt.duration_ms,
        0,
      ),
      prompt_tokens: attempts.reduce(
        (total, attempt) => total + (attempt.usage?.prompt_tokens ?? 0),
        0,
      ),
      completion_tokens: attempts.reduce(
        (total, attempt) => total + (attempt.usage?.completion_tokens ?? 0),
        0,
      ),
      models: [
        ...new Set(attempts.map((attempt) => attempt.model).filter(Boolean)),
      ],
    };
  }
  return report;
}

async function main() {
  const root = new URL("../", import.meta.url);
  const dataset = JSON.parse(
    await readFile(new URL("data/extraction-source.json", root), "utf8"),
  );
  const reference = JSON.parse(
    await readFile(
      new URL(".local/spec10/reference-review.json", root),
      "utf8",
    ),
  );
  const frozen = JSON.parse(
    await readFile(
      new URL(".local/spec10/reference-freeze.json", root),
      "utf8",
    ),
  );
  if (hash(reference) !== frozen.sha256)
    throw new Error("The reference changed after the freeze");
  const run = JSON.parse(
    await readFile(new URL(".local/spec10/current-run.json", root), "utf8"),
  );
  const trace = [];
  const original = execFileSync(
    "git",
    ["show", "e3a8420:src/catalog/normalize.ts"],
    { encoding: "utf8" },
  );
  const legacy = await import(
    `data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(original)).toString("base64")}`
  );
  const report = await evaluateExtraction({
    dataset,
    reference,
    run: run.fingerprint,
    legacyNormalize: legacy.normalizeQuantity,
    readResult: async (record) => {
      try {
        const result = JSON.parse(
          await readFile(resolve(run.directory, `${record.code}.json`), "utf8"),
        );
        if (
          result.fingerprint !== run.fingerprint ||
          (result.kind === "completed" &&
            (result.source_digest !== hash(record) ||
              result.candidate_digest !== hash(result.candidate)))
        )
          throw new Error(`Stale extraction result for ${record.code}`);
        for (const attempt of result.attempts)
          trace.push({
            event: "extraction",
            run_id: run.fingerprint,
            record_id: record.code,
            source_digest: hash(record),
            attempt: attempt.attempt,
            duration_ms: attempt.duration_ms,
            outcome: attempt.outcome,
            output_digest: hash(attempt.input ?? null),
          });
        return result;
      } catch (error) {
        if (error.code === "ENOENT") return null;
        throw error;
      }
    },
  });
  await writeFile(
    new URL(".local/spec10/extraction-trace.jsonl", root),
    trace.map((event) => JSON.stringify(event)).join("\n") + "\n",
  );
  await writeFile(
    new URL(".local/spec10/extraction-report.json", root),
    `${JSON.stringify(report, null, 2)}\n`,
  );
  for (const [split, result] of Object.entries(report.splits))
    process.stdout.write(
      `${JSON.stringify({ split, records: result.final.records, completed: result.completed, exact: result.final.exact_records, package: result.final.fields.package.correct, requests: result.api_requests })}\n`,
    );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
)
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
