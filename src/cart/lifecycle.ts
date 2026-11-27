export type CheckoutDecision =
  | { kind: "PAYMENT_FROZEN" }
  | { kind: "REBUILD_CHECKOUT" }
  | { kind: "NEEDS_DETAILS" }
  | { kind: "NEEDS_BUYER_APPROVAL" };

export function checkoutDecision(
  status: "ACTIVE" | "SUPERSEDED" | "EXPIRED" | "PAYMENT_FROZEN",
  hasDetails: boolean,
): CheckoutDecision {
  switch (status) {
    case "PAYMENT_FROZEN":
      return { kind: "PAYMENT_FROZEN" };
    case "SUPERSEDED":
    case "EXPIRED":
      return { kind: "REBUILD_CHECKOUT" };
    case "ACTIVE":
      return { kind: hasDetails ? "NEEDS_BUYER_APPROVAL" : "NEEDS_DETAILS" };
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
}
