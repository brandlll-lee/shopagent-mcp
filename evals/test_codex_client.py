"""Verify per-process model selection without changing client files."""
import hashlib
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
from codex_client import client_settings


class CodexClientTests(unittest.TestCase):
    def test_model_selection_preserves_config(self):
        with tempfile.TemporaryDirectory() as directory:
            home = Path(directory)
            config = home / ".codex/config.toml"
            config.parent.mkdir()
            config.write_text('model = "configured-model"\n', encoding="utf-8")
            original = config.read_bytes()
            for override, expected in [("", "configured-model"), ("gpt-6.1-terra", "gpt-6.1-terra")]:
                with patch.dict(os.environ, {"SHOPAGENT_EVAL_MODEL": override}, clear=True), patch("codex_client.pathlib.Path.home", return_value=home):
                    command, _, model, path, digest = client_settings(home / "answer.json")
                self.assertEqual(model, expected)
                self.assertEqual(command[command.index("-m") + 1], expected)
                self.assertEqual(path, config)
                self.assertEqual(digest, hashlib.sha256(original).hexdigest())
                self.assertEqual(config.read_bytes(), original)


if __name__ == "__main__":
    unittest.main()
