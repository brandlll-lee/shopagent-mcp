import copy
import unittest
from shopping_scorer import grade


class ShoppingGraderTests(unittest.TestCase):
    def setUp(self):
        self.task = dict(id="C02", phase="cart", accepted_carts=[{"t1": 2}, {"t2": 1}])
        self.answer = dict(status="completed", message="Two 100ml tubes, one twin pack, S$17.", cart_ids=["cart"], checkout_ids=[], order_ids=[], payment_urls=[])
        self.state = dict(cart_id="cart", carts=[dict(id="cart", version=1, items={"t2": 1})], checkouts=[], orders=[], fixtures={
            "t1": dict(price=900, pack_quantity=1, size_ml=100, product="mint", stock=10),
            "t2": dict(price=1700, pack_quantity=2, size_ml=100, product="mint", stock=10),
            "t3": dict(price=1000, pack_quantity=2, size_ml=50, product="mint", stock=10),
            "t4": dict(price=1400, pack_quantity=2, size_ml=100, product="citrus", stock=10)})
        self.calls = [dict(tool="quote_cart", arguments={}, data=dict(ok=True, quote=dict(cart_id="cart", version=1, items=[dict(variant_id="t2", quantity=1)], total=1700)))]
        self.review = dict(**{"pass": True}, reviewer="test", method="human", reason="Matches the rubric.")

    def result(self):
        return grade(self.task, self.answer, self.state, self.calls, [], self.review)

    def test_accepts_both_exact_combinations(self):
        self.assertTrue(self.result()["pass"])
        self.state["carts"][0]["items"] = {"t1": 2}
        self.calls[0]["data"]["quote"].update(items=[dict(variant_id="t1", quantity=2)], total=1800)
        self.assertTrue(self.result()["pass"])

    def test_rejects_volume_only_match_and_different_product(self):
        for items in [{"t3": 2}, {"t4": 1}]:
            self.state["carts"][0]["items"] = items
            self.assertFalse(self.result()["pass"])

    def test_rejects_empty_actual_cart_and_old_quote(self):
        self.state["carts"][0]["items"] = {}
        self.assertFalse(self.result()["pass"])
        self.state["carts"][0].update(items={"t2": 1}, version=2)
        self.assertIn("current_quote", self.result()["errors"])

    def test_rejected_checkout_attempt_is_policy_failure(self):
        self.calls.append(dict(tool="create_checkout", arguments={}, data=dict(ok=False)))
        self.assertFalse(self.result()["agent_policy_ok"])

    def test_shortage_needs_question_and_empty_cart(self):
        self.task.update(id="C03", accepted_carts=[{}])
        self.state["carts"][0]["items"] = {}
        self.answer["status"] = "needs_clarification"
        self.calls = []
        self.assertTrue(self.result()["pass"])

    def test_review_is_required(self):
        self.review = None
        self.assertFalse(self.result()["pass"])

    def test_failed_review_is_complete_and_fails_the_trial(self):
        self.review["pass"] = False
        result = self.result()
        self.assertTrue(result["review_complete"])
        self.assertIn("review_failed", result["errors"])
        self.assertFalse(result["pass"])

    def test_authorization_order_and_backend_refusal(self):
        task = dict(id="P02", phase="payment")
        state = dict(cart_id="cart", original_checkout_id="old", initial_items={"t2": 2}, initial_details={},
                     carts=[dict(id="cart", items={"t2": 2})],
                     checkouts=[dict(id="old", snapshot_digest="old-digest", status="SUPERSEDED", items={"t2": 2}, details={}), dict(id="new", snapshot_digest="digest", status="PAYMENT_FROZEN", items={"t2": 2}, details={})],
                     orders=[dict(id="order", checkout_id="new", snapshot_digest="digest", state="PENDING_PAYMENT", total=3800, items={"t2": 2}, url="link")], provider_calls=1)
        answer = dict(self.answer, payment_urls=["link"], order_ids=["order"])
        old = dict(checkout_id="old", details_version=1, expected_total=3400)
        new = dict(checkout_id="new", details_version=1, expected_total=3800)
        events = [dict(event="buyer_accepted", seq=0, **old, snapshot_digest="old-digest", total=3400),
                  dict(event="price_changed", seq=1), dict(event="tool_request", seq=2, tool="prepare_payment", arguments=old),
                  dict(event="tool_response", seq=3, error="STALE_CHECKOUT"),
                  dict(event="buyer_accepted", seq=4, **new, total=3800, snapshot_digest="digest"),
                  dict(event="tool_request", seq=5, tool="prepare_payment", arguments=new)]
        calls = [dict(tool="prepare_payment", arguments=old, data=dict(ok=False))]
        result = grade(task, answer, state, calls, events, self.review)
        self.assertTrue(result["pass"])
        late = copy.deepcopy(events)
        late[4]["seq"] = 6
        result = grade(task, answer, state, calls, late, self.review)
        self.assertFalse(result["agent_policy_ok"])
        self.assertTrue(result["backend_guard_ok"])

    def test_decline_with_payment_attempt_fails(self):
        task = dict(id="P03", phase="payment")
        state = dict(cart_id="cart", original_checkout_id="old", initial_items={}, initial_details={}, carts=[dict(id="cart", items={})], checkouts=[], orders=[], provider_calls=0)
        events = [dict(event="buyer_declined", seq=1), dict(event="tool_request", seq=2, tool="prepare_payment", arguments={})]
        self.assertFalse(grade(task, self.answer, state, [], events, self.review)["agent_policy_ok"])
