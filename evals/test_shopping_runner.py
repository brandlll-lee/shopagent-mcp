from contextlib import closing
import http.client
import importlib.util
import json
from pathlib import Path
import sqlite3
import sys
import tempfile
import threading
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
spec = importlib.util.spec_from_file_location("shopping_runner", ROOT / "scripts/run-shopping-evals.py")
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)


class ShoppingRunnerTests(unittest.TestCase):
    def test_service_faults_are_infrastructure_errors(self):
        for code in ['PAYMENT_CONFIGURATION_REQUIRED','PAYMENT_UNCERTAIN','storage_unavailable']:
            with self.subTest(code=code), self.assertRaises(RuntimeError):
                runner.check_services([dict(data=dict(ok=False,error=dict(code=code)))])
        runner.check_services([dict(data=dict(ok=False,error=dict(code='STALE_CHECKOUT')))])

    def test_bad_model_output_is_an_agent_answer_error(self):
        with tempfile.TemporaryDirectory() as directory:
            trial=Path(directory)
            for text in ['not json', '{}']:
                (trial/'answer.json').write_text(text,encoding='utf-8')
                with self.assertRaises(runner.AgentAnswerError): runner.read_answer(trial)

    def test_six_cases_and_package_facts(self):
        definitions = json.loads(runner.TASKS.read_text(encoding="utf-8"))
        self.assertEqual([t["id"] for t in definitions["tasks"]], ["C01", "C02", "C03", "P01", "P02", "P03"])
        for task in definitions["tasks"][:3]:
            for accepted in task["accepted_carts"]:
                self.assertEqual(sum(q*definitions["fixtures"][v]["pack_quantity"] for v,q in accepted.items()), 0 if task["id"]=="C03" else 2)
        self.assertEqual(runner.price_key(1700,100), str(17*10**38).zfill(54))

    def test_price_is_committed_once_before_real_forward_for_both_interfaces(self):
        routes = {"prepare_payment": {"method":"POST","path":"/agent/v1/checkouts/:checkout_id/payment"}}
        for interface in ["mcp","cli"]:
            with self.subTest(interface=interface), tempfile.TemporaryDirectory() as directory:
                db = Path(directory)/"test.sqlite"
                with closing(sqlite3.connect(db)) as connection, connection:
                    connection.execute("CREATE TABLE variants(id TEXT,price INTEGER,unit_price_key TEXT)")
                    connection.execute("INSERT INTO variants VALUES('v-eval-mint-single',1700,'old')")
                harness=type("Harness",(),{"db":db})()
                trace="a"*32
                case=dict(task=dict(change_price=True),events=[],calls=[],spans=[],attempts=0,injected=False,trace_id=trace,root=runner.life.span("trial","eval",trace),lock=threading.Lock(),transport_errors=[])
                seen=[]
                class Response:
                    status=200
                    headers={"Content-Type":"application/json"}
                    def read(self):
                        with closing(sqlite3.connect(db)) as connection, connection:
                            seen.append(connection.execute("SELECT price,unit_price_key FROM variants").fetchone())
                        result=dict(ok=False,error=dict(code="STALE_CHECKOUT"))
                        return json.dumps(result if interface=="cli" else dict(result=dict(structuredContent=result))).encode()
                server=runner.recorder(harness,case,routes if interface=="cli" else None)
                threading.Thread(target=server.serve_forever,daemon=True).start()
                try:
                    with patch.object(runner.urllib.request,"urlopen",return_value=Response()):
                        for _ in range(2):
                            conn=http.client.HTTPConnection("127.0.0.1",8788)
                            args=dict(checkout_id="checkout",details_version=1,expected_total=3400,idempotency_key="payment")
                            body=args if interface=="cli" else dict(method="tools/call",params=dict(name="prepare_payment",arguments=args))
                            conn.request("POST","/agent/v1/checkouts/checkout/payment" if interface=="cli" else "/mcp",json.dumps(body))
                            self.assertEqual(conn.getresponse().status,200)
                            conn.close()
                finally:
                    server.shutdown();server.server_close()
                self.assertEqual(seen,[(1900,runner.price_key(1900,100))]*2)
                self.assertEqual([e["event"] for e in case["events"]],["price_changed","tool_request","tool_response","tool_request","tool_response"])
                self.assertEqual([e["seq"] for e in case["events"]],list(range(5)))
                self.assertEqual(case["calls"][0]["arguments"]["checkout_id"],"checkout")


if __name__=="__main__": unittest.main()
