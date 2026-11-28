import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { hash } from "./extract-catalog.mjs";
import { validateReview } from "../src/catalog/publication.ts";

export function reviewHtml({ dataset, mode, candidates = {}, review = null }) {
  if (!["reference", "publication"].includes(mode))
    throw new Error("Unknown review mode");
  const payload = JSON.stringify({
    dataset,
    mode,
    candidates: mode === "publication" ? candidates : {},
    review,
    source_digest: hash(dataset),
  }).replaceAll("<", "\\u003c");
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ShopAgent 商品审核</title>
<style>:root{color-scheme:light;--ink:#202923;--muted:#59665d;--line:#dce2dc;--paper:#f7f8f4;--green:#225e46}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.6 system-ui,sans-serif}main{max-width:1400px;margin:auto;padding:32px}header{display:flex;justify-content:space-between;align-items:center;gap:24px}h1{font-size:28px;margin:0}p{color:var(--muted)}nav{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:24px 0}label{display:block;font-weight:600}input,select,textarea,button{font:inherit}input,select,textarea{border:1px solid var(--line);border-radius:6px;padding:10px;background:white;color:var(--ink)}input{width:200px}select{max-width:500px}button{border:1px solid var(--line);border-radius:6px;padding:10px 18px;cursor:pointer;background:white;color:var(--ink)}button.primary{background:var(--green);color:white;border-color:var(--green)}button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline:3px solid #b08a24;outline-offset:2px}.columns{display:grid;grid-template-columns:1fr 1fr;gap:24px}section{min-width:0;background:white;border:1px solid var(--line);padding:24px;border-radius:8px}h2{font-size:19px;margin-top:0}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.7 ui-monospace,monospace}textarea{width:100%;min-height:500px;font:14px/1.6 ui-monospace,monospace;resize:vertical}.actions{display:flex;gap:12px;margin-top:16px}#status{min-height:28px;font-weight:600}small{color:var(--muted)}@media(max-width:800px){main{padding:16px}.columns{grid-template-columns:1fr}header{align-items:flex-start;flex-direction:column}textarea{min-height:380px}}</style>
<main><header><div><h1 id="heading"></h1><p id="intro"></p></div><button id="export">导出审核结果</button></header>
<nav aria-label="审核控制"><div><label for="reviewer">审核人姓名</label><input id="reviewer" autocomplete="name"></div><div><label for="review-method">审核方式</label><select id="review-method"><option value="human">本人审核</option><option value="ai_assisted">AI 辅助审核</option></select></div><div><label for="record">选择商品</label><select id="record"></select></div><button id="previous">上一条</button><button id="next">下一条</button><span id="progress"></span></nav>
<div class="columns"><section><h2 id="product"></h2><small id="barcode"></small><pre id="source"></pre></section><section><h2>标准字段</h2><label for="candidate">核对原文后编辑 JSON</label><p>未知值保留 null。package 是每包规格和包装数。evidence 填写原文字段与引用。修改后重新确认。</p><textarea id="candidate" spellcheck="false"></textarea><details><summary>校验问题</summary><pre id="errors"></pre></details><div class="actions"><button id="approve" class="primary">确认正确</button><button id="reject">拒绝此条</button></div><p id="status" role="status" aria-live="polite"></p></section></div></main>
<script id="data" type="application/json">${payload}</script><script>
const data=JSON.parse(document.getElementById('data').textContent);
const byId=id=>document.getElementById(id), records=data.dataset.records;
const storageKey='shopagent-review-'+data.mode+'-'+data.source_digest;
let saved={};try{saved=JSON.parse(localStorage.getItem(storageKey)||'{}')}catch{}
let index=0;const decisions=saved.decisions||Object.fromEntries((data.review?.records||[]).map(r=>[r.code,r])), drafts=saved.drafts||Object.fromEntries((data.review?.records||[]).map(r=>[r.code,JSON.stringify(r.value,null,2)]));
byId('reviewer').value=saved.reviewer||data.review?.records[0]?.reviewer||'';
byId('review-method').value=data.review?.records[0]?.review_method||'human';
byId('heading').textContent=data.mode==='reference'?'商品参考答案':'商品发布审核';
byId('intro').textContent=data.mode==='reference'?'仅依据原文填写。此页面不显示模型答案。参考答案用于评分，不会直接发布商品。':'核对模型提取的字段与原文。导出后仍须由发布脚本校验。';
const blank={package:null,category:null,purpose:null,ingredients_text:null,variant_attributes:[],claims:[],evidence:[]};
for(const [i,r] of records.entries()){const option=document.createElement('option');option.value=i;option.textContent=(i+1)+'. '+r.product_name;byId('record').append(option)}
function persist(){try{localStorage.setItem(storageKey,JSON.stringify({reviewer:byId('reviewer').value,decisions,drafts}))}catch{byId('status').textContent='浏览器无法保存进度，请导出文件。'}}
function progress(){byId('progress').textContent=Object.keys(decisions).length+' / '+records.length+' 已审核'}
function show(){const r=records[index],c=data.candidates[r.code];byId('record').value=index;byId('product').textContent=r.product_name;byId('barcode').textContent=r.code;const {split,...raw}=r;byId('source').textContent=JSON.stringify(raw,null,2);byId('candidate').value=drafts[r.code]||JSON.stringify(c?.candidate||blank,null,2);byId('errors').textContent=JSON.stringify(c?.attempts?.at(-1)?.errors||[],null,2);byId('status').textContent=decisions[r.code]?.decision==='approved'?'已确认':decisions[r.code]?.decision==='rejected'?'已拒绝':'';progress()}
function remember(){drafts[records[index].code]=byId('candidate').value;persist()}
byId('candidate').addEventListener('input',()=>{delete decisions[records[index].code];remember();progress();byId('status').textContent='已修改，请重新确认。'});
byId('reviewer').addEventListener('input',persist);
byId('record').addEventListener('change',()=>{remember();index=Number(byId('record').value);show()});
byId('previous').onclick=()=>{remember();index=Math.max(0,index-1);show()};byId('next').onclick=()=>{remember();index=Math.min(records.length-1,index+1);show()};
function decide(decision){try{const reviewer=byId('reviewer').value.trim();if(!reviewer)throw Error('先填写审核人姓名。');const r=records[index];const value=JSON.parse(byId('candidate').value);decisions[r.code]={code:r.code,decision,reviewer,review_method:byId('review-method').value,reviewed_at:new Date().toISOString(),value,source:r,candidate_digest:data.candidates[r.code]?.candidate_digest||null};remember();show()}catch(e){byId('status').textContent=e.message}}
byId('approve').onclick=()=>decide('approved');byId('reject').onclick=()=>decide('rejected');
byId('export').onclick=()=>{remember();const content={kind:data.mode,source_digest:data.source_digest,records:Object.values(decisions)};const url=URL.createObjectURL(new Blob([JSON.stringify(content,null,2)+'\\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=data.mode+'-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);byId('status').textContent='已导出 '+content.records.length+' 条审核记录。未审核的商品不会自动批准。'};
show();</script></html>`;
}

async function main() {
  const mode = process.argv[2];
  const root = new URL("../", import.meta.url);
  const dataset = JSON.parse(
    await readFile(new URL("data/extraction-source.json", root), "utf8"),
  );
  if (mode === "freeze") {
    const reference = JSON.parse(
      await readFile(
        new URL(".local/spec10/reference-review.json", root),
        "utf8",
      ),
    );
    await validateReview(dataset, reference);
    if (reference.kind !== "reference")
      throw new Error("Freeze the reference review");
    const target = new URL(".local/spec10/reference-freeze.json", root);
    let previous;
    try {
      previous = JSON.parse(await readFile(target, "utf8"));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    if (previous && previous.sha256 !== hash(reference))
      throw new Error(
        "The frozen reference differs. Start a separate evaluation run",
      );
    if (!previous)
      await writeFile(
        target,
        JSON.stringify(
          {
            sha256: hash(reference),
            records: reference.records.length,
            review_method: [
              ...new Set(
                reference.records.map((record) => record.review_method),
              ),
            ],
            independent_human_review: reference.records.every(
              (record) => record.review_method === "human",
            ),
            frozen_at: new Date().toISOString(),
          },
          null,
          2,
        ),
      );
    process.stdout.write(`Frozen reference ${hash(reference)}\n`);
    return;
  }
  const candidates = {};
  if (mode === "publication") {
    const current = JSON.parse(
      await readFile(new URL(".local/spec10/current-run.json", root), "utf8"),
    );
    for (const record of dataset.records) {
      try {
        candidates[record.code] = JSON.parse(
          await readFile(
            resolve(current.directory, `${record.code}.json`),
            "utf8",
          ),
        );
      } catch {}
    }
  }
  await mkdir(new URL(".local/spec10/", root), { recursive: true });
  let review = null;
  try {
    review = JSON.parse(
      await readFile(
        new URL(`.local/spec10/${mode}-review.json`, root),
        "utf8",
      ),
    );
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  if (
    review &&
    (review.kind !== mode || review.source_digest !== hash(dataset))
  )
    throw new Error("The review does not match this source and mode");
  await writeFile(
    new URL(`.local/spec10/${mode}-review.html`, root),
    reviewHtml({ dataset, mode, candidates, review }),
  );
  process.stdout.write(`Created .local/spec10/${mode}-review.html\n`);
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
)
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
