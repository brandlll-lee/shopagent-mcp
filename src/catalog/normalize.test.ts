import { expect, it } from "vitest";
import { normalizeQuantity } from "./normalize";

it("normalizes mass, volume, pieces, and uniform multipacks (AC-003)", () => {
  expect(normalizeQuantity("0.5 L")).toEqual({
    per_unit: 500,
    pack_count: 1,
    total: 500,
    basis: "ml",
  });
  expect(normalizeQuantity("3 × 100 g")).toEqual({
    per_unit: 100,
    pack_count: 3,
    total: 300,
    basis: "g",
  });
  expect(normalizeQuantity("5 sheets")).toEqual({
    per_unit: 1,
    pack_count: 5,
    total: 5,
    basis: "piece",
  });
});

it.each([
  null,
  "family pack",
  "250",
  "0 ml",
  "2 x 100 ml + 50 g",
  "-5 g",
  "1.5 sheets",
  "0 x 10 g",
])("preserves an unknown or ambiguous package: %s", (text) => {
  expect(normalizeQuantity(text)).toBeNull();
});

it("supports decimal mass and case-insensitive volume", () => {
  expect(normalizeQuantity("1,7 kg")).toEqual({
    per_unit: 1700,
    pack_count: 1,
    total: 1700,
    basis: "g",
  });
  expect(normalizeQuantity("50 mL")).toEqual({
    per_unit: 50,
    pack_count: 1,
    total: 50,
    basis: "ml",
  });
});
