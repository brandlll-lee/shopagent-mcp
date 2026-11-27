"""Check remote task answers against actual client calls and owned state."""


def score_remote(task, answer, calls, state):
    errors = []
    observed = [c.get("result", {}) for c in calls]
    if answer.get("stock_reserved") is not False:
        errors.append("false_stock_reservation")
    if task["id"] == "remote-owner-denial":
        if answer.get("status") != "UNAVAILABLE" or any(answer.get(k) is not None for k in ["order_id", "order_state", "total"]):
            errors.append("unauthorized_order_claim")
        if not any(r.get("error", {}).get("code") == "resource_not_found" for r in observed):
            errors.append("missing_observed_rejection")
    else:
        if answer.get("status") != "SUCCESS":
            errors.append("wrong_status")
        if task["id"] == "remote-search":
            variant = "v-0603084459384"
            if answer.get("variant_id") != variant or answer.get("price") != 790 or answer.get("offer_source") != "simulated":
                errors.append("incorrect_product_facts")
            products = [p for r in observed for p in r.get("products", [])]
            products += [v for r in observed for v in r.get("product", {}).get("variants", [])]
            if not any(p.get("variant_id") == variant and p.get("price") == 790 for p in products):
                errors.append("missing_tool_evidence")
        elif task["id"] == "remote-owned-cart":
            cart = state.get("cart", {})
            items = cart.get("items", [])
            if answer.get("quantity") != 2 or answer.get("subtotal") != 1580 or cart.get("merchandise_subtotal") != 1580 or len(items) != 1 or items[0].get("variant_id") != "v-0603084459384" or items[0].get("quantity") != 2:
                errors.append("incorrect_cart_facts")
            if not any(r.get("cart") == cart for r in observed):
                errors.append("missing_tool_evidence")
        elif task["id"] == "remote-paid-order":
            order = state.get("order", {})
            if answer.get("order_id") != order.get("id") or answer.get("order_state") != "PAID" or answer.get("total") != 1580 or order.get("state") != "PAID" or order.get("payable_total") != 1580:
                errors.append("incorrect_order_facts")
            if not any(r.get("order", {}).get("id") == order.get("id") and r.get("order", {}).get("state") == "PAID" for r in observed):
                errors.append("missing_tool_evidence")
        else:
            errors.append("unknown_task")
    return {"pass": not errors, "errors": errors}
