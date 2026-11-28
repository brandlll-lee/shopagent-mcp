"""Read published guides with an isolated Agent through MCP and CLI."""
import argparse
import datetime
import hashlib
import http.server
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
import uuid

ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT/'evals'))
from site_scorer import score_site
from codex_client import client_settings, client_version
from cli_eval_support import decode_request


def parse_response(data, content_type='application/json'):
    raw=data.decode()
    if 'text/event-stream' not in content_type:
        return json.loads(raw)
    lines=[]
    for line in raw.splitlines():
        if not line and lines:
            break
        if line.startswith('data:'):
            lines.append(line[5:].removeprefix(' '))
    return json.loads('\n'.join(lines))


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--task',choices=['find-product','extraction-evidence'])
    parser.add_argument('--interface',choices=['mcp','cli'])
    args=parser.parse_args()
    assert os.environ.get('SHOPAGENT_EVAL_CLIENT')=='opencode'
    command,environment,model,config,before=client_settings(ROOT/'evals/site-answer.schema.json')
    node=shutil.which('node')
    origin=json.loads((ROOT/'wrangler.demo.jsonc').read_text())['vars']['APP_URL']
    tasks=json.loads((ROOT/'evals/site-tasks.json').read_text())
    area=ROOT/'.local/spec11'/('eval-'+datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ'))
    area.mkdir(parents=True)
    routes=json.loads(subprocess.check_output([node,'cli/bin/shopagent.mjs','tools'],cwd=ROOT))['operations']
    results=[]
    for task in tasks:
        if args.task and task['id']!=args.task:continue
        for interface in ([args.interface] if args.interface else ['mcp','cli']):
            trial=area/(task['id']+'-'+interface);trial.mkdir()
            session=json.loads(subprocess.check_output([node,'scripts/session-setup.mjs','--remote'],cwd=ROOT,env=environment,stderr=subprocess.PIPE))
            calls=[]
            trace_id=uuid.uuid4().hex
            class Proxy(http.server.BaseHTTPRequestHandler):
                def log_message(self,*_):pass
                def do_POST(self):self.forward()
                def do_GET(self):self.forward()
                def forward(self):
                    if self.path!='/mcp' and not(self.path.startswith('/agent/v1/products') and (self.command=='GET' or self.path=='/agent/v1/products/batch')):
                        self.send_error(403);return
                    body=self.rfile.read(int(self.headers.get('Content-Length','0')))
                    headers={'User-Agent':'shopagent-evaluation/1.0','Authorization':'Bearer '+session['token'],'Content-Type':'application/json','Accept':'application/json, text/event-stream','traceparent':'00-'+trace_id+'-'+uuid.uuid4().hex[:16]+'-01'}
                    request=urllib.request.Request(origin+self.path,data=body if self.command=='POST' else None,headers=headers,method=self.command)
                    try:response=urllib.request.urlopen(request,timeout=60)
                    except urllib.error.HTTPError as error:response=error
                    data=response.read()
                    self.send_response(response.status)
                    self.send_header('Content-Type',response.headers.get('Content-Type','application/json'))
                    self.end_headers();self.wfile.write(data)
                    if self.path=='/mcp' and (self.command!='POST' or not body):return
                    if self.path=='/mcp':
                        incoming=json.loads(body)
                        if incoming.get('method')!='tools/call':return
                    parsed=parse_response(data,response.headers.get('Content-Type','application/json'))
                    if self.path=='/mcp':
                        name=incoming['params']['name'];arguments=incoming['params']['arguments'];parsed=parsed.get('result',{}).get('structuredContent',{})
                    else:name,arguments=decode_request(self.command,self.path,body.decode(),routes)
                    calls.append({'tool':name,'arguments':arguments,'result':parsed,'request_id':response.headers.get('x-request-id'),'trace_id':response.headers.get('x-trace-id'),'status':response.status})
            server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Proxy)
            thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
            address=f'http://127.0.0.1:{server.server_port}'
            env=environment.copy();env['SHOPAGENT_SESSION_TOKEN']=session['token']
            servers={'public_reader':{'command':node,'args':[str(ROOT/'scripts/discovery-reader.mjs')],'env':{'SHOPAGENT_PUBLIC_ORIGIN':origin,'SHOPAGENT_READ_LOG':str(trial/'reads.jsonl')}}}
            if interface=='mcp':servers['shopagent']={'url':address+'/mcp','bearer_token_env_var':'SHOPAGENT_SESSION_TOKEN','enabled_tools':['search_products','search_products_batch','get_product']}
            else:servers['cli_evaluator']={'command':node,'args':[str(ROOT/'scripts/cli-evaluator.mjs')],'env':{'SHOPAGENT_API_URL':address,'SHOPAGENT_SESSION_TOKEN':'{env:SHOPAGENT_SESSION_TOKEN}'}}
            def toml(value):
                if isinstance(value,dict):return '{'+','.join(json.dumps(k)+'='+toml(v) for k,v in value.items())+'}'
                return json.dumps(value)
            settings='mcp_servers='+toml(servers)
            prompt=f"Use the public reader to read the published documentation. Use the assigned {interface.upper()} shopping interface. Start at {origin}/docs/. Task: {task['prompt']} Cite the URLs you actually read. For the extraction review_method use the source field value. Do not use other tools."
            started=time.monotonic();result={'task':task['id'],'interface':interface,'pass':False,'errors':[]}
            try:
                process=subprocess.run(command+['-c',settings,'-o',str(trial/'answer.json'),prompt],cwd=ROOT,env=env,stdin=subprocess.DEVNULL,capture_output=True,timeout=630)
                (trial/'stdout.jsonl').write_bytes(process.stdout);(trial/'stderr.log').write_bytes(process.stderr)
                reads=[json.loads(line) for line in (trial/'reads.jsonl').read_text(encoding='utf-8').splitlines()] if (trial/'reads.jsonl').exists() else []
                if process.returncode or not (trial/'answer.json').exists():result.update(infrastructure_error=True,errors=['client_failed'])
                else:
                    answer=json.loads((trial/'answer.json').read_text(encoding='utf-8'))
                    result.update(score_site(task['id'],answer,calls,reads,origin),answer=answer)
                result.update(calls=calls,reads=reads)
            except subprocess.TimeoutExpired:result.update(infrastructure_error=True,errors=['client_timeout'])
            finally:
                server.shutdown();server.server_close()
                subprocess.run([node,'scripts/session-revoke.mjs',session['session_id'],'--remote'],cwd=ROOT,env=environment,check=True,capture_output=True)
            result['duration_seconds']=round(time.monotonic()-started,2);results.append(result)
            (area/'results.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
            print(task['id'],interface,'PASS' if result['pass'] else 'FAIL',result['errors'],flush=True)
            if result.get('infrastructure_error'):break
        if results and results[-1].get('infrastructure_error'):break
    report={'executed_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'revision':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),'model':model,'client':client_version(command),'origin':origin,'config_unchanged':before==hashlib.sha256(config.read_bytes()).hexdigest(),'attempts':len(results),'passed':sum(r['pass'] for r in results),'results':results}
    report['file_sha256']={name:hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in ['scripts/run-site-evals.py','scripts/opencode_client.py','scripts/discovery-reader.mjs','evals/site_scorer.py','evals/site-tasks.json','evals/site-answer.schema.json']}
    (area/'report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps({k:report[k] for k in ['attempts','passed','model','config_unchanged']}),str(area),flush=True)
    return 0 if report['config_unchanged'] and results and all(r['pass'] for r in results) else 1

if __name__=='__main__':raise SystemExit(main())
