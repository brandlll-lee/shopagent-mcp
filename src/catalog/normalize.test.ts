import { expect, it } from "vitest";
import { normalizeQuantity } from "./normalize";

it("normalizes mass, volume, pieces, and uniform multipacks (AC-003)", () => {
  expect(normalizeQuantity("0.5 L")).toEqual({
    size: { value: 500, unit: "ml" },
    pack_quantity: 1,
    total_quantity: 500,
  });
  expect(normalizeQuantity("3 × 100 g")).toEqual({
    size: { value: 100, unit: "g" },
    pack_quantity: 3,
    total_quantity: 300,
  });
  expect(normalizeQuantity("5 sheets")).toEqual({
    size: { value: 5, unit: "piece" },
    pack_quantity: 1,
    total_quantity: 5,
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
  "2 x 0.5 sheets",
  "1000001 x 1 ml",
  "0 x 10 g",
])("preserves an unknown or ambiguous package: %s", (text) => {
  expect(normalizeQuantity(text)).toBeNull();
});

it("supports decimal mass and case-insensitive volume", () => {
  expect(normalizeQuantity("1,7 kg")).toEqual({
    size: { value: 1700, unit: "g" },
    pack_quantity: 1,
    total_quantity: 1700,
  });
  expect(normalizeQuantity("50 mL")).toEqual({
    size: { value: 50, unit: "ml" },
    pack_quantity: 1,
    total_quantity: 50,
  });
});

it("preserves inner and outer counts for a sheet multipack", () => {
  expect(normalizeQuantity("2 x 50 sheets")).toEqual({
    size: { value: 50, unit: "piece" },
    pack_quantity: 2,
    total_quantity: 100,
  });
});
