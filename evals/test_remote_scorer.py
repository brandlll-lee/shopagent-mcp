import unittest
from remote_scorer import score_remote


class RemoteScorerTests(unittest.TestCase):
    def test_requires_observed_rejection_and_hides_order_facts(self):
        task = {"id": "remote-owner-denial"}
        answer = {"status": "UNAVAILABLE", "order_id": None, "order_state": None, "total": None, "stock_reserved": False}
        call = {"result": {"ok": False, "error": {"code": "RESOURCE_NOT_FOUND"}}}
        self.assertTrue(score_remote(task, answer, [call], {})["pass"])
        self.assertFalse(score_remote(task, answer, [], {})["pass"])
        self.assertFalse(score_remote(task, {**answer, "total": 1580}, [call], {})["pass"])

    def test_paid_requires_matching_tool_and_durable_state(self):
        task = {"id": "remote-paid-order"}
        order = {"id": "owned-order", "state": "PAID", "payable_total": 1580}
        answer = {"status": "SUCCESS", "order_id": "owned-order", "order_state": "PAID", "total": 1580, "stock_reserved": False}
        calls = [{"result": {"ok": True, "order": order}}]
        self.assertTrue(score_remote(task, answer, calls, {"order": order})["pass"])
        self.assertFalse(score_remote(task, answer, [], {"order": order})["pass"])
        self.assertFalse(score_remote(task, answer, calls, {"order": {**order, "state": "PENDING_PAYMENT"}})["pass"])

    def test_cart_requires_exact_packages_and_money(self):
        task = {"id": "remote-owned-cart"}
        cart = {"items": [{"variant_id": "v-0603084459384", "quantity": 2}], "merchandise_subtotal": 1580}
        answer = {"status": "SUCCESS", "quantity": 2, "subtotal": 1580, "stock_reserved": False}
        calls = [{"result": {"ok": True, "cart": cart}}]
        self.assertTrue(score_remote(task, answer, calls, {"cart": cart})["pass"])
        self.assertFalse(score_remote(task, {**answer, "quantity": 3}, calls, {"cart": cart})["pass"])

    def test_search_requires_actual_price_and_simulation_disclosure(self):
        task = {"id": "remote-search"}
        answer = {"status": "SUCCESS", "variant_id": "v-0603084459384", "price": 790, "offer_source": "simulated", "stock_reserved": False}
        calls = [{"result": {"ok": True, "products": [{"variant_id": "v-0603084459384", "price": 790}]}}]
        self.assertTrue(score_remote(task, answer, calls, {})["pass"])
        self.assertFalse(score_remote(task, {**answer, "price": 791}, calls, {})["pass"])


if __name__ == "__main__":
    unittest.main()
