export function unitOrderKey(price: number, total: number): string {
  const denominator = BigInt(Math.round(total * 1e6));
  if (
    !Number.isSafeInteger(price) ||
    price < 0 ||
    price > 1e9 ||
    denominator <= 0n ||
    denominator >= 10n ** 22n
  )
    throw new Error("Unsupported unit-price ratio");
  // Denominators below 10^22 give distinct ratios a gap greater than 10^-44.
  return ((BigInt(price) * 10n ** 44n) / denominator)
    .toString()
    .padStart(54, "0");
}
