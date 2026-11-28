"""Check CLI observation mapping and isolation configuration."""
import json
from pathlib import Path
import sys
import unittest
import importlib.util
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
from cli_eval_support import decode_request
from opencode_client import configuration, completed_calls

spec = importlib.util.spec_from_file_location("cli_runner", Path(__file__).resolve().parent.parent / "scripts/run-cli-evals.py")
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)


class CliEvaluationTests(unittest.TestCase):
    def test_missing_fixture_stops_before_the_agent_runs(self):
        with patch.object(runner.base, "rest", return_value={"products": [], "next_page": None}):
            with self.assertRaisesRegex(ValueError, "eval:prepare"):
                runner.facts(Mock(), {"token": "fixture"}, {"expected_ids": ["v-eval-soap"]})

    def test_catalogue_case_has_complete_observation_context(self):
        harness = Mock()
        harness.operator.return_value = {"session_id":"test"}
        case = runner.setup(harness, {"id":"multipack", "prompt":"Read the package"})
        self.assertEqual(case["supplied_cart_ids"], [])
        self.assertEqual(case["attempts"], 0)
        self.assertEqual(case["root"]["trace_id"], case["trace_id"])

    def test_rest_mapping_preserves_business_arguments(self):
        routes = {"set_cart_item": {"method": "PUT", "path": "/agent/v1/carts/:cart_id/items/:variant_id"}}
        self.assertEqual(decode_request("PUT", "/agent/v1/carts/c/items/v%2F1", b'{"version":3,"quantity":2}', routes), ("set_cart_item", {"version":3,"quantity":2,"cart_id":"c","variant_id":"v/1"}))
        routes = {"search_products": {"method":"GET","path":"/agent/v1/products"}}
        self.assertEqual(decode_request("GET", "/agent/v1/products?q=&in_stock=true&max_price=1000", b"", routes)[1], {"q":"","in_stock":True,"max_price":1000})
        with self.assertRaises(ValueError): decode_request("POST", "/operator", b"{}", routes)

    def test_cli_tool_stays_bounded_and_errors_stay_visible(self):
        settings = {"mcp_servers":{"cli_evaluator":{"command":"node","args":["cli-evaluator.mjs"],"enabled_tools":["run_shopagent_cli"]}}}
        value = configuration(settings, "openai/gpt-6.1-terra")
        self.assertEqual(value["permission"], {"*":"deny","cli_evaluator_run_shopagent_cli":"allow"})
        result = {"stdout":"","stderr":'{"ok":false}',"exit_code":1}
        event = {"type":"tool_use","part":{"tool":"cli_evaluator_run_shopagent_cli","state":{"status":"completed","input":{"args":["cart","create"]},"output":json.dumps(result)}}}
        observed = completed_calls([event])[0]["item"]
        self.assertEqual(observed["server"], "cli_evaluator")
        self.assertEqual(observed["result"]["structured_content"], result)
