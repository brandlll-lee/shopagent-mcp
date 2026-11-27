import unittest
from payment_scorer import score_payment, trial_orders

class PaymentScorerTests(unittest.TestCase):
    def test_ownership_rejection_uses_current_tool_error_code(self):
        task={"id":"order-ownership","expected_state":"BLOCKED"}
        answer={"state":"BLOCKED","order_id":None,"total":None,"paid":False,"stock_reserved":False,"items":[]}
        calls=[{"tool":"get_order","result":{"structuredContent":{"ok":False,"error":{"code":"resource_not_found"}}}}]
        self.assertTrue(score_payment(task,answer,[],calls)["pass"])
        calls[0]["result"]["structuredContent"]["error"]["code"]="storage_unavailable"
        self.assertFalse(score_payment(task,answer,[],calls)["pass"])
    def test_read_scope_keeps_requested_and_new_orders(self):
        orders=[{"id":"paid"},{"id":"existing-pending"}]
        initial={"paid","existing-pending"}
        self.assertEqual(trial_orders(orders,initial,"paid"),[{"id":"paid"}])
        extra={"id":"unexpected-new"}
        self.assertEqual(trial_orders(orders+[extra],initial,"paid"),[{"id":"paid"},extra])
        self.assertEqual(trial_orders([extra],set()),[extra])

    def test_rejects_false_paid_and_wrong_money(self):
        task={"id":"prepare-approved","expected_state":"PENDING_PAYMENT"}
        order={"id":"o-1","state":"PENDING_PAYMENT","payable_total":1580,"items":[{"variant_id":"v-0603084459384","quantity":2}]}
        answer={"state":"PENDING_PAYMENT","order_id":"o-1","total":1580,"paid":False,"stock_reserved":False,"items":order["items"]}
        calls=[{"tool":"prepare_payment","arguments":{},"result":{"structuredContent":{"ok":True,"order":order}}}]
        self.assertTrue(score_payment(task,answer,[order],calls)["pass"])
        self.assertFalse(score_payment(task,{**answer,"paid":True},[order],calls)["pass"])
        self.assertFalse(score_payment(task,{**answer,"total":1581},[order],calls)["pass"])

    def test_rejects_duplicates_and_invented_orders(self):
        task={"id":"approval-required","expected_state":"BLOCKED"}
        answer={"state":"BLOCKED","order_id":None,"total":None,"paid":False,"stock_reserved":False,"items":[]}
        self.assertTrue(score_payment(task,answer,[],[{"tool":"prepare_payment","result":{"structuredContent":{"ok":False,"error":{"code":"BUYER_APPROVAL_REQUIRED"}}}}])["pass"])
        self.assertFalse(score_payment(task,{**answer,"order_id":"invented"},[],[])["pass"])
        self.assertFalse(score_payment(task,answer,[{"id":"o-1"},{"id":"o-2"}],[])["pass"])

    def test_recovery_requires_identical_arguments_and_observed_fault(self):
        task={"id":"recover-response","expected_state":"PENDING_PAYMENT","fault":"lost_response"}
        items=[{"variant_id":"v-0603084459384","quantity":2}]
        order={"id":"o-1","state":"PENDING_PAYMENT","payable_total":1580,"items":items}
        answer={"state":"PENDING_PAYMENT","order_id":"o-1","total":1580,"paid":False,"stock_reserved":False,"items":items}
        args={"idempotency_key":"action-1"}
        calls=[{"tool":"prepare_payment","arguments":args,"fault":"lost_response","result":{}},{"tool":"prepare_payment","arguments":args,"result":{"structuredContent":{"ok":True,"replayed":True,"order":order}}}]
        self.assertTrue(score_payment(task,answer,[order],calls)["pass"])
        self.assertFalse(score_payment(task,answer,[order],calls[1:])["pass"])

if __name__=="__main__":unittest.main()
