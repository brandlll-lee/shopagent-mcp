import { expect, it } from "vitest";
import { unitOrderKey } from "./unit-order";

it("orders exact supported ratios independently of display rounding", () => {
  const values = [
    [0, 100],
    [1, 0.000001],
    [1e9, 0.000001],
    [100, 100],
    [200, 200],
    [101, 100.000001],
    [100, 99.999999],
    [1, 1e9],
    [1, 999999999.999999],
    [1, Number.MAX_SAFE_INTEGER],
    [2, Number.MAX_SAFE_INTEGER - 1],
  ];
  for (let i = 1; i < 200; i++)
    values.push([(i * 7919) % 1e9, ((i * 3571) % 100000) / 1e6]);
  const oracle = values.map(([price, total], index) => ({
    price,
    total,
    index,
  }));
  const expected = [...oracle].sort((a, b) => {
    const left = BigInt(a.price) * BigInt(Math.round(b.total * 1e6));
    const right = BigInt(b.price) * BigInt(Math.round(a.total * 1e6));
    return left < right ? -1 : left > right ? 1 : a.index - b.index;
  });
  const actual = [...oracle].sort((a, b) => {
    const left = unitOrderKey(a.price, a.total),
      right = unitOrderKey(b.price, b.total);
    return left < right ? -1 : left > right ? 1 : a.index - b.index;
  });
  expect(actual.map((r) => r.index)).toEqual(expected.map((r) => r.index));
  expect(unitOrderKey(100, 100)).toBe(unitOrderKey(200, 200));
});
