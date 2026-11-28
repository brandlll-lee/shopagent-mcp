import assert from "node:assert/strict";
import test from "node:test";
import { scoreFields } from "./extraction-scorer.mjs";

test("keeps failed extractions in the denominator and does not reward absent output", () => {
  const result = scoreFields(
    [
      { code: "1", reference: { package: null }, candidate: null },
      { code: "2", reference: { package: null }, candidate: { package: null } },
    ],
    ["package"],
  );
  assert.equal(result.exact_records, 1);
  assert.equal(result.records, 2);
  assert.equal(result.fields.package.correct_unknown, 1);
});

test("detects lost package structure even when total content is equal", () => {
  const result = scoreFields(
    [
      {
        code: "1",
        reference: {
          package: { size: { value: 50, unit: "piece" }, pack_quantity: 2 },
        },
        candidate: {
          package: { size: { value: 1, unit: "piece" }, pack_quantity: 100 },
        },
      },
    ],
    ["package"],
  );
  assert.equal(result.exact_records, 0);
  assert.equal(result.fields.package.predicted_known, 1);
  assert.equal(result.fields.package.correct_known, 0);
});

test("compares unordered claims and preserves the full ingredient string", () => {
  const expected = {
    claims: ["Vegan", "Organic"],
    ingredients_text: "Aqua, Glycerin",
  };
  const result = scoreFields(
    [
      {
        code: "1",
        reference: expected,
        candidate: { claims: ["organic", "Vegan"], ingredients_text: "Aqua" },
      },
    ],
    ["claims", "ingredients_text"],
  );
  assert.equal(result.fields.claims.correct, 1);
  assert.equal(result.fields.ingredients_text.correct, 0);
});
