import { packageQuantity, type PackageQuantity } from "./extraction.ts";

export type Quantity = PackageQuantity;

export function normalizeQuantity(text: string | null): Quantity | null {
  if (!text) return null;
  const match = text
    .trim()
    .toLowerCase()
    .replaceAll(",", ".")
    .match(
      /^(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(ml|cl|l|mg|g|kg|pieces?|sheets?|pcs?)$/,
    );
  if (!match) return null;
  const count = Number(match[1] ?? 1);
  const value = Number(match[2]);
  const unit = match[3];
  if (!Number.isSafeInteger(count) || count <= 0 || count > 1e6 || value <= 0)
    return null;
  if (/^(piece|sheet|pc)/.test(unit)) {
    return Number.isSafeInteger(value) && count <= 1e6 && count * value <= 1e9
      ? packageQuantity({
          size: { value, unit: "piece" },
          pack_quantity: count,
        })
      : null;
  }
  const factors: Record<string, number> = {
    ml: 1,
    cl: 10,
    l: 1000,
    mg: 0.001,
    g: 1,
    kg: 1000,
  };
  const size = Number((value * factors[unit]).toFixed(6));
  const total = Number((size * count).toFixed(6));
  if (!Number.isFinite(total) || total <= 0 || total > 1e9) return null;
  return packageQuantity({
    size: { value: size, unit: /l$/.test(unit) ? "ml" : "g" },
    pack_quantity: count,
  });
}
