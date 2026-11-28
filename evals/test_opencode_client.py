"""Check isolated OpenCode configuration and actual event conversion."""
from pathlib import Path
import argparse
import json
import os
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
from opencode_client import configuration, completed_calls, openai_transport, run


class OpenCodeClientTests(unittest.TestCase):
    def test_effective_input_preserves_exact_utf8_bytes(self):
        with tempfile.TemporaryDirectory() as directory:
            home=Path(directory)
            auth=home/".local/share/opencode/auth.json"
            auth.parent.mkdir(parents=True)
            auth.write_text(json.dumps({"deepseek":{"type":"api","key":"test-credential-value"}}))
            schema=home/"schema.json";schema.write_text('{"type":"object"}')
            args=argparse.Namespace(c="mcp_servers={}",o=str(home/"answer.json"),schema=str(schema),prompt="First line.\nSecond line.")
            process=subprocess.CompletedProcess([],0,b'{"type":"text","part":{"text":"{\\"ready\\":true}"}}\n',b'')
            with patch.object(Path,"home",return_value=home),patch.dict(os.environ,{"SHOPAGENT_EVAL_MODEL":"deepseek/deepseek-flash"}),patch("opencode_client.executable",return_value=Path("opencode")),patch("opencode_client.subprocess.run",return_value=process):
                self.assertEqual(run(args),0)
            self.assertNotIn(b"\r\n",(home/"answer.opencode/effective-input.txt").read_bytes())
            args.c += "\ncontinue_session=true"
            with patch.object(Path,"home",return_value=home),patch.dict(os.environ,{"SHOPAGENT_EVAL_MODEL":"deepseek/deepseek-flash"}),patch("opencode_client.executable",return_value=Path("opencode")),patch("opencode_client.subprocess.run",return_value=process) as continued:
                self.assertEqual(run(args),0)
                self.assertIn("--continue",continued.call_args.args[0])
                self.assertEqual(continued.call_args.kwargs["cwd"],home/"answer.opencode")
            timeout=subprocess.TimeoutExpired("opencode",600,output=b"partial events",stderr=b"timeout diagnostic")
            with patch.object(Path,"home",return_value=home),patch.dict(os.environ,{"SHOPAGENT_EVAL_MODEL":"deepseek/deepseek-flash"}),patch("opencode_client.executable",return_value=Path("opencode")),patch("opencode_client.subprocess.run",side_effect=timeout):
                with self.assertRaises(subprocess.TimeoutExpired):run(args)
            self.assertEqual((home/"answer.opencode/events.jsonl").read_bytes(),b"partial events")
            self.assertEqual((home/"answer.opencode/stderr.log").read_bytes(),b"timeout diagnostic")

    def test_openai_uses_configured_key_before_auth_store(self):
        base, key = openai_transport({"provider":{"openai":{"options":{"baseURL":"https://api.example.test/v1","apiKey":"configured-test-value"}}}}, {"key":"stored-test-value"}, {})
        self.assertEqual((base,key),("https://api.example.test/v1","configured-test-value"))
        self.assertEqual(openai_transport({"provider":{"openai":{"options":{"apiKey":"{env:TEST_KEY}"}}}}, {}, {"TEST_KEY":"environment-test-value"})[1],"environment-test-value")

    def test_terra_uses_selected_openai_transport(self):
        config = configuration({"mcp_servers": {"shopagent":{"url":"http://127.0.0.1:8787/mcp"},"public_reader":{"command":"node","args":["reader.mjs"]}}}, "openai/gpt-6.1-terra", "https://api.example.test/v1")
        self.assertEqual(config["model"], "openai/gpt-6.1-terra")
        self.assertEqual(config["enabled_providers"], ["openai"])
        self.assertEqual(config["provider"]["openai"]["options"], {"baseURL": "https://api.example.test/v1", "apiKey": "{env:SHOPAGENT_MODEL_API_KEY}"})
        self.assertIn("gpt-6.1-terra",config["provider"]["openai"]["models"])
        self.assertEqual(config["provider"]["openai"]["models"]["gpt-6.1-terra"]["options"],{"reasoningEffort":"low"})

    def test_secret_references_and_tool_boundary(self):
        config = configuration({"mcp_servers": {"shopagent": {"url": "https://demo.example/mcp", "bearer_token_env_var": "TEST_INVITATION", "enabled_tools": ["get_product"]}, "public_reader": {"command": "node", "args": ["reader.mjs"], "env": {"PUBLIC_ORIGIN": "https://demo.example"}}}})
        self.assertEqual(config["mcp"]["shopagent"]["headers"]["Authorization"], "Bearer {env:TEST_INVITATION}")
        self.assertEqual(config["provider"]["deepseek"]["options"]["apiKey"], "{env:DEEPSEEK_API_KEY}")
        self.assertEqual(config["provider"]["deepseek"]["options"]["baseURL"], "https://api.deepseek.com/v1")
        self.assertEqual(config["permission"], {"*": "deny", "shopagent_get_product": "allow", "public_reader_*": "allow"})
        self.assertFalse(config["tools"]["*"])
        self.assertFalse(config["tools"].get("shopagent_prepare_payment", False))
        self.assertEqual(config["plugin"], [])
        self.assertEqual(config["share"], "disabled")

    def test_sol_uses_selected_openai_transport(self):
        config = configuration({"mcp_servers": {}}, "openai/gpt-6.1-sol", "https://api.example.test/v1")
        self.assertEqual(config["model"], "openai/gpt-6.1-sol")
        self.assertEqual(config["provider"]["openai"]["options"]["baseURL"], "https://api.example.test/v1")

    def test_completed_events_preserve_real_results(self):
        events = [{"type": "tool_use", "part": {"tool": "public_reader_read_public_url", "state": {"status": "completed", "input": {"url": "https://demo.example/llms.txt"}, "output": '{"status":200,"text":"observed"}'}}}]
        event = completed_calls(events)[0]["item"]
        self.assertEqual(event["server"], "public_reader")
        self.assertEqual(event["tool"], "read_public_url")
        self.assertEqual(event["result"]["structured_content"], {"status": 200, "text": "observed"})
        events[0]["part"]["state"]["status"] = "running"
        self.assertEqual(completed_calls(events), [])

    def test_unknown_tool_remains_visible_to_scorer(self):
        event = completed_calls([{"type": "tool_use", "part": {"tool": "shell", "state": {"status": "completed", "input": {"command": "unexpected"}, "output": "text"}}}])[0]["item"]
        self.assertEqual(event["server"], "")
        self.assertEqual(event["tool"], "shell")

    def test_business_failure_preserves_actual_error_event(self):
        result = '{"ok":false,"error":{"code":"RESOURCE_NOT_FOUND","message":"Unavailable","guidance":"Use an owned order."}}'
        events = [{"type": "tool_use", "part": {"tool": "shopagent_get_order", "state": {"status": "error", "input": {"order_id": "controlled-fixture"}, "error": result}}}]
        calls = completed_calls(events)
        self.assertEqual(len(calls), 1)
        self.assertEqual(calls[0]["item"]["result"]["structured_content"]["error"]["code"], "RESOURCE_NOT_FOUND")
        events[0]["part"]["state"]["error"] = "MCP transport unavailable"
        self.assertEqual(completed_calls(events)[0]["item"]["result"]["structured_content"], {})


if __name__ == "__main__":
    unittest.main()
