"""Build per-process Codex settings without changing normal configuration."""
import hashlib
import json
import os
import pathlib
import shutil
import tomllib

def client_settings(schema):
    if os.environ.get("SHOPAGENT_EVAL_CLIENT") == "opencode":
        from opencode_client import client_settings as opencode_settings
        return opencode_settings(schema)
    path = pathlib.Path(os.environ.get("CODEX_HOME",str(pathlib.Path.home()/".codex")))/"config.toml"
    config = tomllib.loads(path.read_text(encoding="utf-8"))
    environment = os.environ.copy()
    model = os.environ.get("SHOPAGENT_EVAL_MODEL") or config.get("model","gpt-6.1-sol")
    name = config.get("model_provider","openai")
    provider = config.get("model_providers",{}).get(name)
    command = [shutil.which("codex.cmd") or shutil.which("codex"),"exec","--ignore-user-config","--ephemeral","--sandbox","read-only","--json","--color","never","-m",model,"-c","features.shell_tool=false","-c","features.multi_agent=false","-c",'web_search="disabled"',"-c",'model_reasoning_effort="low"',"--output-schema",str(schema)]
    if provider:
        selected = {k:v for k,v in provider.items() if k != "experimental_bearer_token"}
        if provider.get("experimental_bearer_token"):
            environment["SHOPAGENT_EVAL_API_KEY"] = provider["experimental_bearer_token"]
            selected.update(env_key="SHOPAGENT_EVAL_API_KEY",requires_openai_auth=False)
        command += ["-c",f"model_provider={json.dumps(name)}"]
        for key,value in selected.items():
            command += ["-c",f"model_providers.{name}.{key}={json.dumps(value)}"]
    return command,environment,model,path,hashlib.sha256(path.read_bytes()).hexdigest()


def client_version(command):
    import subprocess
    if os.environ.get("SHOPAGENT_EVAL_CLIENT") == "opencode":
        from opencode_client import executable
        return "opencode " + subprocess.check_output([str(executable()), "--version"], text=True).strip()
    return subprocess.check_output([command[0], "--version"], text=True).strip()
