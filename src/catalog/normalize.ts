export type Quantity = {
  per_unit: number;
  pack_count: number;
  total: number;
  basis: "ml" | "g" | "piece";
};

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
  if (!Number.isSafeInteger(count) || count <= 0 || value <= 0) return null;
  if (/^(piece|sheet|pc)/.test(unit)) {
    const total = count * value;
    return Number.isSafeInteger(total)
      ? { per_unit: 1, pack_count: total, total, basis: "piece" }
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
  const per_unit = Number((value * factors[unit]).toFixed(6));
  const total = Number((per_unit * count).toFixed(6));
  if (!Number.isFinite(total) || total <= 0 || total > 1e9) return null;
  return {
    per_unit,
    pack_count: count,
    total,
    basis: /l$/.test(unit) ? "ml" : "g",
  };
}
