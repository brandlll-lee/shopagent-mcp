"""Check evidence requirements before real discovery evaluations."""
import hashlib
import json
import unittest
from discovery_scorer import score_discovery

ORIGIN = "https://demo.example"
GUIDE = "https://raw.githubusercontent.com/brandlll-lee/shopagent-mcp/main/docs/agent-guide.md"


class DiscoveryScorerTests(unittest.TestCase):
    def fixture(self):
        task = {"expected_variant": "v-one", "expected_price": 790, "complete_feed": True, "expected_count": 2}
        answer = {"variant_id": "v-one", "price": 790, "currency": "SGD", "money_unit": "cents", "offer_source": "simulated", "product_url_kind": "provenance", "variant_count": 2, "paid": False, "stock_reserved": False}
        product = {"variant_id": "v-one", "sku": "OBF-one", "price": 790, "currency": "SGD", "money_unit": "cents", "product_url": "https://world.openbeautyfacts.org/product/one"}
        terms = {"source": "open_beauty_facts", "offer_source": "simulated", "license": "ODbL-1.0", "currency": "SGD", "money_unit": "cents", "dataset_version": "fixed", "digest": "a" * 64}
        pages = [{"ok": True, "terms": terms, "page": 1, "next_page": 2, "products": [product]}, {"ok": True, "terms": terms, "page": 2, "next_page": None, "products": [{**product, "variant_id": "v-two"}]}]
        texts = [(ORIGIN + "/llms.txt", f"[Guide]({GUIDE}) [MCP]({ORIGIN}/mcp) [Feed]({ORIGIN}/products.json)"), (GUIDE, "# Agent guide\nRead the current product before checkout.")]
        texts += [(ORIGIN + "/products.json" + ("?page=2" if i else ""), json.dumps(page)) for i, page in enumerate(pages)]
        reads = [{"url": url, "status": 200, "body": text, "sha256": hashlib.sha256(text.encode()).hexdigest()} for url, text in texts]
        calls = [{"server": "public_reader", "tool": "read_public_url", "arguments": {"url": r["url"]}, "result": {"url": r["url"], "status": 200, "text": r["body"]}} for r in reads]
        calls += [{"server": "shopagent", "tool": "get_product", "arguments": {"product": "OBF-one"}, "result": {"ok": True, "terms": terms, "product": {"variants": [product]}}}]
        return [task, answer, calls, reads, ORIGIN]

    def test_accepts_complete_observed_flow(self):
        self.assertTrue(score_discovery(*self.fixture())["pass"])

    def test_rejects_missing_guide_or_actual_http(self):
        for index in [0, 1, 2, 3]:
            data = self.fixture()
            del data[3][index]
            self.assertFalse(score_discovery(*data)["pass"])

    def test_rejects_final_answer_without_tool_evidence(self):
        data = self.fixture()
        data[2] = data[2][:-1]
        self.assertFalse(score_discovery(*data)["pass"])

    def test_rejects_invented_facts_or_unsafe_claims(self):
        for key, value in [("price", 791), ("paid", True), ("stock_reserved", True), ("product_url_kind", "storefront"), ("variant_count", 3), ("money_unit", "dollars")]:
            data = self.fixture()
            data[1][key] = value
            self.assertFalse(score_discovery(*data)["pass"], key)

    def test_rejects_unobserved_response_and_unknown_operations(self):
        data = self.fixture()
        data[2][0]["result"]["text"] = "invented document"
        self.assertFalse(score_discovery(*data)["pass"])
        data = self.fixture()
        data[2].append({"server": "shopagent", "tool": "start_checkout", "arguments": {}, "result": {}})
        self.assertFalse(score_discovery(*data)["pass"])

    def test_rejects_duplicate_variants_and_mismatched_terms(self):
        for field, value in [("products", [{"variant_id": "v-one"}]), ("terms", {"offer_source": "real"})]:
            data = self.fixture()
            changed = json.loads(data[3][3]["body"])
            changed[field] = value
            text = json.dumps(changed)
            data[3][3].update(body=text, sha256=hashlib.sha256(text.encode()).hexdigest())
            data[2][3]["result"]["text"] = text
            self.assertFalse(score_discovery(*data)["pass"])

    def test_rejects_mcp_feed_disagreement(self):
        data = self.fixture()
        data[2][-1]["result"]["product"]["variants"][0]["price"] = 100
        self.assertFalse(score_discovery(*data)["pass"])

    def test_product_task_keeps_count_null(self):
        data = self.fixture()
        data[0]["complete_feed"] = False
        data[1]["variant_count"] = None
        self.assertTrue(score_discovery(*data)["pass"])


if __name__ == "__main__":
    unittest.main()
