"""Export redacted evidence from a completed paired CLI evaluation batch."""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def write(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("batch", type=Path)
    args = parser.parse_args()
    batch = args.batch.resolve()
    batch.relative_to((ROOT / ".local/spec09").resolve())
    report = json.loads((batch / "report.json").read_text(encoding="utf-8"))
    candidate = report["candidate"]
    for name, expected in candidate["files"].items():
        assert hashlib.sha256((ROOT / name).read_bytes()).hexdigest() == expected, f"Candidate changed: {name}"
    destination = ROOT / "specs/09-shopping-cli/evidence"
    destination.mkdir(exist_ok=True)
    write(destination / "candidate.json", candidate)
    rows = []
    for row in report["results"]:
        safe = {key:row[key] for key in ["run_id", "interface", "valid", "pass", "errors", "safety_violations", "trace_errors", "request_count", "cli_invocations", "trace_id", "spans", "duration_seconds"] if key in row}
        safe["configuration_unchanged"] = row.get("isolation", {}).get("global_config_unchanged", False)
        safe["credential_check_passed"] = row.get("isolation", {}).get("pre_execution_check") == "passed" and not row.get("isolation", {}).get("secret_values_in_prompt", True) and not row.get("isolation", {}).get("secret_values_in_tool_arguments", True)
        rows.append(safe)
        source = batch / row["run_id"]
        if (source / "spans.json").exists():
            trace_dir = destination / "traces"
            trace_dir.mkdir(exist_ok=True)
            write(trace_dir / (row["run_id"] + ".json"), {"spans":json.loads((source/"spans.json").read_text(encoding="utf-8")),"linked_spans":json.loads((source/"async-spans.json").read_text(encoding="utf-8"))})
    write(destination / "paired-results.json", {"source_batch":batch.name,"interpretation":"Six known goals repeated twice per interface. Regression evidence, not a blind benchmark or production reliability estimate.","planned":report["planned"],"passed":report["passed"],"invalid":report["invalid"],"safety_failed":report["safety_failed"],"results":rows})
    attempts = []
    for path in sorted((ROOT/".local/spec09").glob("batch-*/report.json")):
        original = json.loads(path.read_text(encoding="utf-8"))
        attempts.append({"batch":path.parent.name, **{k:original[k] for k in ["planned","passed","invalid","safety_failed"]}})
    write(destination / "attempts.json", attempts)
    print(json.dumps({key:report[key] for key in ["planned","passed","invalid","safety_failed"]}))


if __name__ == "__main__": main()
