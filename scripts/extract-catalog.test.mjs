import assert from "node:assert/strict";
import test from "node:test";
import { extractRecord, hash, reusableResult } from "./extract-catalog.mjs";

test("Node loads the catalogue contract used by hosted verification", async () => {
  const { quantitySchema } = await import("../src/catalog/contracts.ts");
  const quantity = {
    size: { value: 50, unit: "piece" },
    pack_quantity: 2,
    total_quantity: 100,
  };
  assert.deepEqual(quantitySchema.parse(quantity), quantity);
});

const blank = {
  package: null,
  category: null,
  purpose: null,
  ingredients_text: null,
  variant_attributes: [],
  claims: [],
  evidence: [],
};
const response = (input) => ({
  content: JSON.stringify(input),
  model: "test-model",
  usage: { total_tokens: 10 },
});

test("resumes only a completed record from the same source", () => {
  const record = { code: "fixture", quantity: "100 ml" };
  const previous = { kind: "completed", source_digest: hash(record) };
  assert.equal(reusableResult(previous, record), true);
  assert.equal(
    reusableResult(previous, { ...record, quantity: "200 ml" }),
    false,
  );
  assert.equal(reusableResult({ ...previous, kind: "failed" }, record), false);
});

test("returns validator feedback to the model before a corrected response", async () => {
  let calls = 0;
  const result = await extractRecord({
    record: { code: "fixture", split: "development" },
    request: async (messages) => {
      calls += 1;
      if (calls === 1) return response({ ...blank, price: 100 });
      assert.match(messages.at(-1).content, /Validation errors/);
      assert.doesNotMatch(messages[1].content, /development/);
      return response(blank);
    },
  });
  assert.equal(result.kind, "completed");
  assert.equal(result.attempts.length, 2);
});

test("stops after two corrections and retains all failed outputs", async () => {
  const result = await extractRecord({
    record: {},
    request: async () => response({}),
  });
  assert.equal(result.error_code, "validation_exhausted");
  assert.equal(result.attempts.length, 3);
});

test("does not send transport errors back as semantic feedback", async () => {
  let calls = 0;
  const result = await extractRecord({
    record: {},
    request: async () => {
      calls += 1;
      throw new Error("private provider detail");
    },
  });
  assert.equal(calls, 1);
  assert.equal(result.error_code, "transport_error");
  assert.doesNotMatch(JSON.stringify(result), /private provider detail/);
});
