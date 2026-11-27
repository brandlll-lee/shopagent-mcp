"""Run the existing evaluation contract with an isolated OpenCode V1 client."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tomllib

ROOT = Path(__file__).resolve().parent.parent
MODEL = "deepseek/deepseek-flash"


def executable():
    command = shutil.which("opencode.cmd") or shutil.which("opencode")
    if not command:
        raise RuntimeError("Install OpenCode before running this evaluation client.")
    native = Path(command).parent / "node_modules/opencode-ai/bin/opencode.exe"
    return native if native.is_file() else Path(command)


def client_settings(schema):
    path = Path(os.environ.get("CODEX_HOME", str(Path.home() / ".codex"))) / "config.toml"
    command = [sys.executable, str(Path(__file__).resolve()), "--schema", str(schema)]
    return command, os.environ.copy(), os.environ.get("SHOPAGENT_EVAL_MODEL", MODEL), path, hashlib.sha256(path.read_bytes()).hexdigest()


def configuration(settings, model=MODEL, base_url="https://api.deepseek.com/v1"):
    if model not in {MODEL, "openai/gpt-6.1-terra"}:
        raise ValueError("Use the approved DeepSeek Flash or OpenAI Terra model.")
    provider, model_name = model.split("/", 1)
    servers, tools = {}, {"*": False}
    permission = {"*": "deny"}
    for name, server in settings["mcp_servers"].items():
        if "url" in server:
            value = {"type": "remote", "url": server["url"], "oauth": False}
            if "bearer_token_env_var" in server:
                value["headers"] = {"Authorization": "Bearer {env:" + server["bearer_token_env_var"] + "}"}
        else:
            value = {"type": "local", "command": [server["command"], *server.get("args", [])], "environment": server.get("env", {})}
        servers[name] = value
        patterns = [name + "_" + tool for tool in server["enabled_tools"]] if server.get("enabled_tools") else [name + "_*"]
        for pattern in patterns:
            tools[pattern] = True
            permission[pattern] = "allow"
    return {
        "model": model,
        "provider": {provider: {"options": {"baseURL": base_url, "apiKey": "{env:DEEPSEEK_API_KEY}" if provider == "deepseek" else "{env:SHOPAGENT_MODEL_API_KEY}"}, "models": {model_name: {"name": model_name, "tool_call": True, "limit": {"context": 1000000, "output": 8192}, **({"options":{"reasoningEffort":"low"}} if provider == "openai" else {})}}}},
        "enabled_providers": [provider], "permission": permission, "tools": tools, "mcp": servers,
        "plugin": [], "snapshot": False, "share": "disabled",
    }


def effective_prompt(prompt, schema):
    return prompt + "\nReturn only one JSON object that satisfies this schema. Do not use Markdown fences.\n" + schema


def openai_transport(config, credential, environment):
    options = config.get("provider", {}).get("openai", {}).get("options", {})
    key = options.get("apiKey") or credential.get("key")
    if key and key.startswith("{env:") and key.endswith("}"):
        key = environment.get(key[5:-1])
    return options.get("baseURL", "https://api.openai.com/v1"), key


def completed_calls(events):
    calls = []
    for event in events:
        part = event.get("part", {})
        state = part.get("state", {})
        if event.get("type") != "tool_use" or state.get("status") not in {"completed", "error"}:
            continue
        tool = part.get("tool", "")
        server = "public_reader" if tool.startswith("public_reader_") else "shopagent" if tool.startswith("shopagent_") else ""
        name = tool[len(server) + 1:] if server else tool
        output = state.get("output", "") if state["status"] == "completed" else state.get("error", "")
        try:
            result = json.loads(output) if isinstance(output, str) else output
        except ValueError:
            result = {}
        if isinstance(result, dict) and "content" in result:
            result = result.get("structuredContent") or next((json.loads(b["text"]) for b in result["content"] if b.get("type") == "text"), {})
        calls.append({"type": "item.completed", "item": {"type": "mcp_tool_call", "server": server, "tool": name, "arguments": state.get("input", {}), "result": {"structured_content": result}}})
    return calls


def run(args):
    settings = tomllib.loads(args.c)
    output = Path(args.o).resolve()
    area = output.parent / (output.stem + ".opencode")
    area.mkdir(parents=True, exist_ok=True)
    auth = Path.home() / ".local/share/opencode/auth.json"
    global_paths = [Path.home() / ".codex/config.toml", auth, Path.home() / ".config/opencode/opencode.json", Path.home() / ".config/opencode/opencode.jsonc"]
    before = {str(p): hashlib.sha256(p.read_bytes()).hexdigest() if p.exists() else None for p in global_paths}
    model = os.environ.get("SHOPAGENT_EVAL_MODEL", MODEL)
    provider = model.split("/", 1)[0]
    credential = json.loads(auth.read_text(encoding="utf-8")).get(provider, {})
    base_url = "https://api.deepseek.com/v1"
    if provider == "openai":
        local_config = json.loads((Path.home() / ".config/opencode/opencode.json").read_text(encoding="utf-8"))
        base_url, key = openai_transport(local_config, credential, os.environ)
        credential = {"type": "api", "key": key}
    if credential.get("type") != "api" or not credential.get("key"):
        raise RuntimeError("A local API credential for the selected provider is required.")
    environment = os.environ.copy()
    for kind in ["CONFIG", "DATA", "CACHE", "STATE"]:
        environment["XDG_" + kind + "_HOME"] = str(area / kind.lower())
    environment.update(OPENCODE_CONFIG_DIR=str(area / "config/opencode"), OPENCODE_DISABLE_PROJECT_CONFIG="true", OPENCODE_DISABLE_CLAUDE_CODE="true", OPENCODE_DISABLE_AUTOUPDATE="true")
    environment["DEEPSEEK_API_KEY" if provider == "deepseek" else "SHOPAGENT_MODEL_API_KEY"] = credential["key"]
    config = configuration(settings, model, base_url)
    environment["OPENCODE_CONFIG_CONTENT"] = json.dumps(config)
    schema = Path(args.schema).read_text(encoding="utf-8")
    prompt = effective_prompt(args.prompt, schema)
    private_values = [credential["key"]] + [os.environ.get(s["bearer_token_env_var"], "") for s in settings["mcp_servers"].values() if "bearer_token_env_var" in s]
    assert all(not value or value not in prompt and value not in json.dumps(config) for value in private_values)
    assert config["permission"]["*"] == "deny" and config["share"] == "disabled"
    (area / "effective-input.txt").write_bytes(prompt.encode("utf-8"))
    try:
        continuation = ["--continue"] if settings.get("continue_session") else []
        process = subprocess.run([str(executable()), "run", "--pure", "--print-logs", "--log-level", "ERROR", "--format", "json", "--model", model, *continuation, prompt], cwd=area, env=environment, stdin=subprocess.DEVNULL, capture_output=True, timeout=600)
    except subprocess.TimeoutExpired as error:
        (area / "events.jsonl").write_bytes(error.stdout or b"")
        (area / "stderr.log").write_bytes(error.stderr or b"")
        raise
    (area / "events.jsonl").write_bytes(process.stdout)
    (area / "stderr.log").write_bytes(process.stderr)
    events = [json.loads(line) for line in process.stdout.decode("utf-8").splitlines() if line.startswith("{")]
    calls = completed_calls(events)
    tool_inputs = json.dumps([event["item"]["arguments"] for event in calls])
    assert all(not value or value not in tool_inputs for value in private_values)
    for event in calls:
        print(json.dumps(event), flush=True)
    texts = [e["part"]["text"] for e in events if e.get("type") == "text"]
    answer = texts[-1].strip() if texts else ""
    if answer.startswith("```"):
        answer = "\n".join(answer.splitlines()[1:-1])
    after = {str(p): hashlib.sha256(p.read_bytes()).hexdigest() if p.exists() else None for p in global_paths}
    audit = {"client": "opencode", "model": model, "provider_base_url": base_url, "global_config_unchanged": before == after, "config_hashes_before": before, "config_hashes_after": after, "secret_values_in_prompt": False, "secret_values_in_tool_arguments": False, "pre_execution_check": "passed", "built_in_tools": "denied", "plugins": "disabled", "sharing": "disabled", "mcp_servers": list(settings["mcp_servers"])}
    (area / "isolation.json").write_text(json.dumps(audit, indent=2) + "\n", encoding="utf-8")
    assert before == after
    parsed = json.loads(answer)
    output.write_text(json.dumps(parsed) + "\n", encoding="utf-8")
    return process.returncode


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--schema", required=True)
    parser.add_argument("-c", required=True)
    parser.add_argument("-o", required=True)
    parser.add_argument("prompt")
    raise SystemExit(run(parser.parse_args()))
