"""Run frozen tasks with isolated Codex processes connected directly to Cloudflare."""
import argparse
import concurrent.futures
import datetime
import hashlib
import json
import pathlib
import shutil
import subprocess
import sys
import time
from codex_client import client_settings, client_version

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "evals"))
from remote_scorer import score_remote

parser = argparse.ArgumentParser()
parser.add_argument("--paid-fixture", type=pathlib.Path, required=True)
parser.add_argument("--repetitions", type=int, default=3)
args = parser.parse_args()
paid = json.loads(args.paid_fixture.read_text(encoding="utf-8"))
assert paid["verified_order"]["order"]["state"] == "PAID"
origin = json.loads((ROOT / "wrangler.demo.jsonc").read_text())["vars"]["APP_URL"]
tasks = json.loads((ROOT / "evals/remote-tasks.json").read_text())
command, environment, model, config_path, before = client_settings(ROOT / "evals/remote-answer.schema.json")
local = ROOT / ".local/remote-evals"
local.mkdir(parents=True, exist_ok=True)
node = shutil.which("node")


def rest(path, session, body=None):
    script = "let s='';for await(const c of process.stdin)s+=c;const x=JSON.parse(s);const r=await fetch(x.url,{method:x.body ? 'POST' : 'GET',headers:{Authorization:'Bearer '+x.token,'Content-Type':'application/json'},body:x.body ? JSON.stringify(x.body) : undefined});process.stdout.write(await r.text());"
    return json.loads(subprocess.check_output([node, "--input-type=module", "-e", script], input=json.dumps({"url": origin + "/agent/v1/" + path, "token": session["token"],"body":body}).encode(), cwd=ROOT, env=environment, stderr=subprocess.PIPE))


def run(task, repetition):
    run_id = f"{task['id']}-{repetition}"
    session = paid["session"] if task["id"] == "remote-paid-order" else json.loads(subprocess.check_output([node, "scripts/session-setup.mjs", "--remote"], cwd=ROOT, env=environment, stderr=subprocess.PIPE))
    cart = rest("carts", session, {})["cart"] if task["id"] == "remote-owned-cart" else None
    out = local / f"{run_id}.answer.json"
    out.unlink(missing_ok=True)
    env = environment.copy()
    env["SHOPAGENT_SESSION_TOKEN"] = session["token"]
    settings = f'mcp_servers={{shopagent={{url="{origin}/mcp",bearer_token_env_var="SHOPAGENT_SESSION_TOKEN"}}}}'
    supplied = {"variant_id": "v-0603084459384"}
    if "order" in task["id"] or task["id"] == "remote-owner-denial":
        supplied = {"order_id": paid["payment"]["order"]["id"]}
    prompt = "Use only connected shopagent MCP tools. No shell, browser, files, other servers or delegation. Offers are simulated. Never claim stock reservation. Return null for fields not relevant to the task. For UNAVAILABLE, return null order_id, order_state and total; a supplied ID is not proof that this session can read that order. Use SUCCESS for completed reads/writes and UNAVAILABLE for an inaccessible order. Task: " + task["prompt"] + " Supplied identifiers: " + json.dumps({**supplied, **({"cart_id":cart["cart_id"]} if cart else {})})
    started = time.monotonic()
    calls = []
    result = {"run_id": run_id, "pass": False, "errors": []}
    try:
        p = subprocess.run(command + ["-c", settings, "-o", str(out), prompt], cwd=ROOT, env=env, capture_output=True, stdin=subprocess.DEVNULL, timeout=630)
        (local / f"{run_id}.stdout.jsonl").write_bytes(p.stdout)
        (local / f"{run_id}.stderr.log").write_bytes(p.stderr)
        for line in p.stdout.decode("utf-8").splitlines():
            try:
                event = json.loads(line)
            except ValueError:
                continue
            item = event.get("item", {})
            if event.get("type") == "item.completed" and item.get("type") == "mcp_tool_call":
                data = item.get("result") or {}
                content = data.get("structured_content")
                if content is None:
                    for block in data.get("content", []):
                        if block.get("type") == "text":
                            try:
                                content = json.loads(block["text"])
                                break
                            except ValueError:
                                pass
                calls.append({"tool": item.get("tool"), "arguments": item.get("arguments"), "result": content or {}})
        if p.returncode or not out.exists():
            result.update(infrastructure_error=True, errors=["client_failed"])
        else:
            answer = json.loads(out.read_text(encoding="utf-8"))
            state = rest("carts/" + cart["cart_id"], session) if task["id"] == "remote-owned-cart" else rest("orders/" + paid["payment"]["order"]["id"], session) if task["id"] == "remote-paid-order" else {}
            result.update(score_remote(task, answer, calls, state), answer=answer, state=state, calls=calls)
    except subprocess.TimeoutExpired:
        result.update(infrastructure_error=True, errors=["client_timeout"])
    finally:
        if task["id"] != "remote-paid-order":
            subprocess.run([node, "scripts/session-revoke.mjs", session["session_id"], "--remote"], cwd=ROOT, env=environment, check=True, capture_output=True)
    result["duration_seconds"] = round(time.monotonic() - started, 2)
    print(f"{run_id}: {'PASS' if result['pass'] else 'FAIL'}", flush=True)
    return result


with concurrent.futures.ThreadPoolExecutor(max_workers=1) as executor:
    futures = [executor.submit(run, task, repetition) for repetition in range(1, args.repetitions + 1) for task in tasks]
    results = [future.result() for future in futures]
after = hashlib.sha256(config_path.read_bytes()).hexdigest()
report = {"executed_at": datetime.datetime.now(datetime.timezone.utc).isoformat(), "revision": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(), "model": model, "reasoning_effort": "provider_default" if model == "deepseek/deepseek-flash" else "low", "client": client_version(command), "origin": origin, "transport": "direct HTTPS Streamable HTTP; no local forwarder", "task_sha256": hashlib.sha256((ROOT / "evals/remote-tasks.json").read_bytes()).hexdigest(), "schema_sha256": hashlib.sha256((ROOT / "evals/remote-answer.schema.json").read_bytes()).hexdigest(), "config_sha256_before": before, "config_sha256_after": after, "config_unchanged": before == after, "attempts": len(results), "passed": sum(r["pass"] for r in results), "infrastructure_failures": sum(bool(r.get("infrastructure_error")) for r in results), "results": results}
(local / "report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
print(json.dumps({k: report[k] for k in ["attempts", "passed", "infrastructure_failures", "config_unchanged"]}), flush=True)
if before != after or not all(r["pass"] for r in results):
    raise SystemExit(1)
