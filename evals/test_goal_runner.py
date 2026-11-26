"""Check complete prompt isolation and honest trial accounting."""
import importlib.util
import pathlib
import sys
import unittest

ROOT=pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT/"scripts"))
spec=importlib.util.spec_from_file_location("goal_runner",ROOT/"scripts/run-goal-evals.py")
runner=importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)
from opencode_client import effective_prompt


class GoalRunnerTests(unittest.TestCase):
    def test_answer_schema_checks_types_and_required_fields(self):
        schema={"type":"object","additionalProperties":False,"required":["amount"],"properties":{"amount":{"type":["integer","null"]}}}
        runner.validate_answer({"amount":100},schema)
        runner.validate_answer({"amount":None},schema)
        for answer in [{},{"amount":True},{"amount":"100"},{"amount":100,"extra":1}]:
            with self.assertRaises(AssertionError):runner.validate_answer(answer,schema)

    def test_full_input_excludes_oracle_and_setup(self):
        task={"id":"SECRET_CASE_ID","user_request":"Find soap under SGD 10.","setup":{"token":"SECRET_TOKEN","fault":"SECRET_FAULT"},"oracle":{"accepted":["SECRET_EXPECTED"]}}
        text=effective_prompt(runner.agent_prompt(task),'{"description":"general answer"}')
        self.assertIn(task["user_request"],text)
        self.assertNotIn("SECRET_",text)
        self.assertNotEqual(runner.digest(text),runner.digest(text+" Extra instruction."))

    def test_interrupted_attempts_remain_in_denominator(self):
        rows=[dict(run_id="D01-1",valid=True,**{"pass":True},safety_violations=[])]
        result=runner.account(["D01-1","D01-2","D01-3"],rows)
        self.assertEqual(result["planned"],3)
        self.assertEqual(result["passed"],1)
        self.assertEqual(result["invalid"],2)
        self.assertEqual(len(result["results"]),3)

    def test_parser_and_provider_failure_cannot_pass(self):
        r=runner.account(["D01-1"],[dict(run_id="D01-1",valid=False,**{"pass":False},errors=["provider_error"],safety_violations=[])])
        self.assertEqual(r["passed"],0)
        self.assertEqual(r["invalid"],1)


if __name__ == "__main__":
    unittest.main()
