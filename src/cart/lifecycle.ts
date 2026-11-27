export type CheckoutDecision =
  | { kind: "PAYMENT_FROZEN" }
  | { kind: "REBUILD_CHECKOUT" }
  | { kind: "NEEDS_DETAILS" }
  | { kind: "NEEDS_BUYER_APPROVAL" }
  | { kind: "READY_FOR_PAYMENT" };

export function checkoutDecision(
  status: "ACTIVE" | "SUPERSEDED" | "EXPIRED" | "PAYMENT_FROZEN",
  hasDetails: boolean,
  hasApproval: boolean,
): CheckoutDecision {
  switch (status) {
    case "PAYMENT_FROZEN":
      return { kind: "PAYMENT_FROZEN" };
    case "SUPERSEDED":
    case "EXPIRED":
      return { kind: "REBUILD_CHECKOUT" };
    case "ACTIVE":
      if (!hasDetails) return { kind: "NEEDS_DETAILS" };
      return {
        kind: hasApproval ? "READY_FOR_PAYMENT" : "NEEDS_BUYER_APPROVAL",
      };
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
}
