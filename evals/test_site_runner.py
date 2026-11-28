import importlib.util
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'scripts'))
spec = importlib.util.spec_from_file_location('site_runner', Path(__file__).resolve().parent.parent / 'scripts/run-site-evals.py')
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)


class SiteRunnerTests(unittest.TestCase):
    def test_json_and_mcp_event_stream_preserve_result(self):
        payload = b'{"result":{"structuredContent":{"ok":true}}}'
        for prefix in [b'event: message\n', b'', b': keepalive\n']:
            self.assertEqual(runner.parse_response(payload), runner.parse_response(prefix + b'data: ' + payload + b'\n\n', 'text/event-stream; charset=utf-8'))


if __name__ == '__main__':
    unittest.main()
