"""Keep invitation failures in the evaluation result set."""
import importlib.util
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parent.parent / "scripts"
sys.path.insert(0, str(SCRIPTS))


class DiscoveryRunnerTests(unittest.TestCase):
    def test_invitation_failure_is_an_infrastructure_result(self):
        module_spec = importlib.util.spec_from_file_location("discovery_runner", SCRIPTS / "run-discovery-evals.py")
        module = importlib.util.module_from_spec(module_spec)
        with patch("codex_client.client_settings", return_value=([], {}, "test-model", Path("config.toml"), "digest")):
            module_spec.loader.exec_module(module)
        error = subprocess.CalledProcessError(1, ["session-setup"], stderr=b"provider unavailable")
        with tempfile.TemporaryDirectory() as directory, patch.object(module, "local", Path(directory)), patch.object(module.subprocess, "check_output", side_effect=error):
            result = module.run({"id": "discover-product"}, 1)
            self.assertFalse(result["pass"])
            self.assertTrue(result["infrastructure_error"])
            self.assertEqual(result["errors"], ["invitation_setup_failed"])
            self.assertEqual((Path(directory) / "discover-product-1.operator.log").read_bytes(), error.stderr)


if __name__ == "__main__":
    unittest.main()
