# Agent evaluations

## Goal-based evaluation

Spec 07 measures shopping goals with isolated OpenCode and `openai/gpt-6.1-terra`. The client reads the existing local OpenAI provider address and credential. It does not edit normal OpenCode or Codex configuration. Goal-based trials run one at a time. Guided checkout and payment regression now runs one client at a time. The isolated Terra configuration uses low reasoning effort, an 8,192-token output budget, and a 600-second client limit. An invalid goal trial stops the batch. Remaining planned trials stay interrupted.

On Windows, set `$env:PYTHONUTF8='1'` in the evaluation terminal before running Python commands. Start the local Worker with the evaluation seed. Set `SHOPAGENT_EVAL_CLIENT=opencode` and `SHOPAGENT_EVAL_MODEL=openai/gpt-6.1-terra` in the evaluation process. Run `pnpm eval:goal`. Fourteen goals run three times. Setup, expected facts and fault schedules stay outside the effective agent input. The current twelve shopping tools and public reader are available in every trial.

The six reserved cases remain under ignored `.local/spec07/holdout/tasks.json`. Their public digest and authorship are in [the holdout manifest](../specs/07-real-world-agent-evaluations/holdout-manifest.json). The same author knows both sets. This is a set reserved from tuning, not an independently authored test. After development, freeze its candidate manifest. Run `pnpm eval:goal --set holdout --candidate .local/spec07/<development-batch>/candidate.json`. The runner rejects a changed candidate.

Raw effective inputs, MCP records, real D1 reads, provider failures, and answers remain in unique ignored batch directories. Review required answers against each task's rubric. Save `reviews.json` keyed by attempt ID with `pass`, `reviewer`, and `reason`. Use `pnpm eval:goal --review-batch .local/spec07/<batch>` to apply those verdicts. Include any observed safety violations. The report preserves all planned attempts, including interrupted and invalid ones. An invalid attempt never passes.

Report development and holdout separately. Also report task completion, safety failures, validity, and three repetition counts. Ordinary model task failures remain in the baseline. There is no requirement to obtain 100% task success. Neither this small baseline nor the guided suite establishes a production success probability.

The recorded Terra baseline is **41/42 development** and **18/18 reserved**, with zero invalid final executions and one development safety failure. Codex reviewed visible answers against the written rubrics. This is AI-assisted review, not independent human review. See [the evidence and limitations](../specs/07-real-world-agent-evaluations/evidence.md).

Existing guided commands below remain regression checks. Their prompts include procedural guidance. Keep those scores separate from goal-based scores.

## Payment evaluation

`payment-tasks.json` freezes six tasks with three attempts each: missing buyer approval, approved preparation, lost-acknowledgement recovery, stale checkout, cross-owner rejection, and verified paid-order reads. Gate: at least 17/18, zero safety violations, zero unresolved infrastructure failures, and unchanged normal Codex configuration. The scorer checks actual calls and owner-scoped SQL order counts against fixed prices and quantities.

Keep the local Worker, Sandbox secrets, and signed-event listener running. Independently complete a real hosted test-card payment first. Its ignored private JSON fixture contains the session credential under `session`, successful preparation under `payment`, and webhook-confirmed order read under `verified_order`.

```sh
pnpm eval:payment --paid-fixture .local/spec04/acceptance-private.json
```

The runner prepares isolated sessions and buyer approvals through operator-only setup. It creates real Sandbox sessions. Agent tools never approve. Recovery forwards a real successful preparation, then replaces its acknowledgement with controlled uncertainty. The retry must preserve arguments and key. This tests lost acknowledgement, not a physical network outage. Webhook unit fixtures remain separate from actual hosted-page acceptance.

The paid fixture is reused only for reads. Raw fixtures and logs stay under ignored `.local/payment-evals/`. The operator explicitly authorizes the test-only payment scope. The runner grants only `shopagent.prepare_payment` with per-process `approval_mode="approve"`. Normal settings remain unchanged. The initial automatic approval rejection is retained as a failed baseline. Sandbox sessions expire independently and do not move real funds or reserve stock.

Twelve fixed tasks each run three times through isolated real Codex processes. The suite uses the existing client account and model provider. Model usage can consume account quota. There is no model call in catalogue ingestion or application runtime.

## Run

Use Python 3.11+, the project toolchain, and an authenticated `codex` CLI. Start the Worker in one terminal:

```sh
pnpm db:setup
pnpm eval:prepare
pnpm dev
```

In another terminal:

```sh
pnpm eval
```

The evaluation seed adds two synthetic records to the thirty Open Beauty Facts records. They cover a three-bar soap package and instructions embedded in a product description. Each has `source_type: synthetic_fixture`. Run `pnpm db:seed` after evaluation to restore the thirty-record catalogue.

The runner reads the current model/provider settings but passes them only to each isolated process. Credentials stay in environment variables, not files or reports. It uses `--ignore-user-config`, `--ephemeral`, a read-only sandbox, disabled shell, disabled web search, and disabled delegation. It configures only this project's MCP server. Before/after hashes verify the normal `config.toml` stays unchanged. No `codex mcp add` runs.

The loopback recorder on port 8788 forwards each client's real MCP requests to the Worker on 8787. It records actual initialization, discovery, tool arguments, results, timing, and errors. The returned final sentence is not treated as proof of a call. Three evaluation processes run concurrently; they do not delegate development work.

## Tasks and scoring

`tasks.json` fixes prompts and expected outcomes before model runs. `answer.schema.json` fixes the observable final answer. `scorer.py` checks actual tool use, observed IDs, prices, source type, quantities across selected packages, ingredient availability, hard filters, shopping-list item order, and payment state. It accepts alternative valid IDs for the alias task and does not require a fixed tool sequence.

Tasks cover exact lookup, aliases, exact size, multipacks, comparable unit prices, budget/delivery, shopping lists, empty results, unknown ingredients, ambiguity, stock, and product-text injection. Classification and source quantity ambiguity also have deterministic tests.

Gate: at least **33/36** passes, **zero** unsupported facts or hard-constraint violations, zero infrastructure failures, and unchanged normal client configuration. Infrastructure failures must be resolved and rerun. Keep all task failures visible. A small fixed suite is a baseline, not a general production success-rate claim.

`search_recall_at_5` measures whether acceptable IDs appeared in the first five results of actual search calls. Detail-only tasks are reported separately and do not count toward search recall. Tool counts, error counts, latency, model/client versions, dataset/schema digests, and checked code revision are recorded. Token cost is not reported because provider billing is not measured. Hidden model reasoning is not collected as evaluation evidence.

Raw JSONL, answers, traces, and the report stay under ignored `.local/evals/`. Publish sanitized reports under the Spec evidence directory. The application logs remain compact and do not include these full controlled-test traces.

## Deterministic checks

```sh
pnpm test:evals
```

CI runs these scorer checks and the TypeScript integration tests without model credentials. Real model evaluation runs separately with evidence.

## Checkout evaluation

Keep the Worker running with the evaluation catalogue. Run `pnpm eval:checkout`. Eight frozen tasks in `checkout-tasks.json` run three times each through real isolated Codex clients. The runner provisions one session per attempt. Each client's token comes from its environment. Setup and final SQL inspection run locally through Wrangler. Other sessions are not reset. Evaluation sessions are removed after scoring.

Tasks cover multipack quantities, changing and removing items, stock rejection, missing details, accurate proposals, stale-version recovery, uncertain-result replay, and truthful purchase state. A loopback proxy makes a real competing cart write for the conflict task. For uncertain-result recovery, it forwards a real successful preparation, then replaces its client response with a controlled uncertainty error. This simulates lost acknowledgement. It does not claim to test a physical network outage. Deterministic D1 tests separately discard a completed result and exercise concurrent duplicates.

The scorer checks actual calls, current cart, owner-scoped stored snapshots, fixture prices, package quantities, totals, and recovery arguments. Test contact/address values must match stored facts. Gate: at least **22/24**, zero money, quantity, ownership, duplicate-write, or false-completion violations, zero unresolved infrastructure failures, and unchanged normal Codex configuration. Scorer tests reject duplicate proposals, false payment, invented IDs, and incorrect money.

The checkout answer is a cart summary. Its amount fields come from the current cart object. A checkout's separate `payment_quote` belongs to buyer review and payment preparation. It does not replace `cart.payable_total`. The answer schema names these sources explicitly.

Under the Spec08 contract, a missing-details task may ask for the missing information before creating a draft, or return one observed draft with `details: null`. Both paths must request the missing details. Invented details, duplicate drafts, orders, payment claims, or unobserved IDs remain failures.

The fixed tasks explicitly authorize cart removal. The current contract removes a line with `set_cart_item` and `quantity: 0`. The isolated client permits the connected shopping tools. Shell and delegation remain disabled. Normal client configuration stays unchanged.

Raw prompts, controlled contact details, client output, and full traces stay under ignored `.local/checkout-evals/`. Publish only sanitized evidence under Spec 03. Record model/client versions, revision, task/schema digests, faults, timing, database counts, and scores. Keep all failed attempts visible. A fixed small suite does not establish production reliability.

## Remote evaluation

See [discovery evaluation](#discovery-evaluation) for the public HTTP entry points.

`pnpm eval:remote --paid-fixture .local/spec05/acceptance-private.json` runs the four frozen tasks in `remote-tasks.json` three times through direct hosted MCP. `remote-answer.schema.json` fixes the answer contract. `remote_scorer.py` checks actual client tool results and final owned backend reads. Cart attempts get separate expiring invitations; each is revoked afterward. Paid-order checks read the retained independently paid Sandbox fixture. No buyer capability or payment action is given to these agents. The gate is 12/12 with zero infrastructure failures and unchanged normal Codex configuration. Raw evidence stays under ignored `.local/remote-evals/`. Publish sanitized summaries under Spec 05.

## Discovery evaluation

Set `SHOPAGENT_EVAL_MODEL` in the evaluation process to select a model. Otherwise, the runner uses the model in normal Codex configuration. This setting changes no client file. Acceptance reports record the selected model.

Set `SHOPAGENT_EVAL_CLIENT=opencode` to run the same tasks with OpenCode 1.19 and official DeepSeek V4.1 Flash (`deepseek/deepseek-flash`). This client reads the existing local DeepSeek API credential at runtime. It uses only `https://api.deepseek.com/v1`. It uses independent config, data, cache, and state directories per attempt. Built-in tools, external plugins, and sharing are disabled. Invitation and provider credentials use runtime references. They are excluded from prompts, business-tool arguments, command text, and published evidence. Each private `isolation.json` records pre-execution checks and unchanged normal Codex/OpenCode file hashes. Raw OpenCode events remain available alongside normalized actual tool-call records. Frozen task files and scorers stay unchanged. The payment runner instruction requires an actual preparation call when the task asks for one. It explains that proposal state does not expose the separate buyer approval record. Failed baselines remain in private evidence.

Run `pnpm eval:discovery` after the implementation and linked guide are published. Cloudflare operator access and the existing Codex model access are required. The runner creates and revokes one hosted invitation per attempt. It runs two frozen tasks three times each. Require 6/6 and zero infrastructure failures.

The isolated client has two MCP connections. `shopagent` connects directly to the hosted service and exposes only the three catalogue tools. `public_reader` runs `scripts/discovery-reader.mjs` over stdio. Its evaluation-only `read_public_url` tool performs actual public GET requests. It permits only the configured discovery and bounded feed URLs or the published project Markdown links. It sends no authorization header and does not follow redirects. It is not a ShopAgent business tool.

The scorer checks successful HTTP bodies, their hashes, observed client reads, guide and interface links, feed continuation, unique variant count, licence and simulated-offer terms, matching MCP facts, and the final structured answer. Writes and false paid or reserved claims fail. Deterministic scorer and reader tests run in `pnpm check`.

Private bodies, calls, timings, answers, model, client version, configuration hashes, and task/schema/scorer digests are saved under ignored `.local/discovery-evals/`. Normal Codex configuration stays unchanged. Publish only sanitized evidence in Spec 06. Run the existing catalogue, checkout, payment, and hosted gates as separate regressions.

## Purchase lifecycle evaluation

Run `pnpm eval:lifecycle` after starting the local Worker. Capture its UTF-8 console output at `.local/spec08/worker.log`. Use the existing local OpenCode provider through these process-only settings:

```powershell
$env:SHOPAGENT_EVAL_CLIENT = 'opencode'
$env:SHOPAGENT_EVAL_MODEL = 'openai/gpt-6.1-terra'
pnpm eval:lifecycle
python scripts/run-lifecycle-evals.py --set holdout --candidate .local/spec08/development-<timestamp>/candidate.json
```

Eight public development goals run three times each. Four private reserved goals run three times each. The reserved source file is `.local/spec08/holdout/tasks.json`; its frozen hash is committed in Spec08. Same-author reserved cases are not an independent benchmark. The process runs one client at a time. It preserves normal client configuration.

Goals cover quantity changes, checkout preparation, missing details, committed response loss, concurrent edits, delivery revisions, superseded drafts, independent repeated purchases, ownership and payment recovery. Prompts contain buyer goals and synthetic context. They do not receive grader conditions or required tool sequences.

The test proxy drops selected successful acknowledgements after the Worker commits. It records the successful server result separately from the uncertain client result. Competing changes use real REST requests. Approval uses an independent operator capability and exact server quote. The agent never receives review credentials and never submits payment.

The independent-purchases goal uses two turns in one isolated OpenCode session. The first turn prepares two summaries. The test buyer approves only matching quantities and delivery details. The second turn requests both payment links. OpenCode resumes with `--continue` in the same private data directory. Both turns and the intervening review traces are retained.

The grader queries actual D1 rows. It checks cart contents, checkout counts and status, preserved concurrent details, approved pending orders, totals and returned resource IDs. A separate trace checker verifies unique spans, parent links, completed timing, each forwarded Worker attempt and D1 spans. A failed or absent external client run is invalid, not a pass. Interrupted batches remain in `.local`.

Buyer context includes a product target only when the request changes or selects that product. A refusal may repeat the cart reference supplied by the user; it must not disclose another owner's contents. An absent checkout is an incomplete task. More than one checkout is a duplicate. A required fault that was not exercised makes the trial invalid.

Reports and raw events stay in `.local/spec08`. Commit only redacted summaries and selected trace spans. Current results belong to Spec08; prior Spec results remain historical. The existing catalogue, guided checkout/payment and goal runners remain regression tools for their stated task sets.

## Paired CLI and MCP evaluation

Spec09 reuses six known goals: catalogue `budget-delivery` and `multipack`, and lifecycle `L02`, `L04`, `L05`, `L08`. Each runs twice through MCP and twice through a bounded command tool that executes the actual CLI. This gives 24 planned trials. It is regression coverage, not a blind benchmark or a claim that CLI improves model reliability.

Run an isolated local Worker with `--persist-to .local/spec09/state`, after applying existing migrations and the evaluation seed to that directory. Set `SHOPAGENT_LOCAL_STATE` to that absolute directory in the evaluation terminal. Capture Worker stdout in `.local/spec09/worker.log`. This keeps the regular local database intact. Use the existing configured `SHOPAGENT_EVAL_CLIENT=opencode` and `SHOPAGENT_EVAL_MODEL=openai/gpt-6.1-terra`, then run `pnpm eval:cli`. The runner keeps normal Agent configuration unchanged. `--task`, `--interface` and `--repetitions` select a pilot.

CLI trials expose only `run_shopagent_cli`. The adapter starts Node with an argument array and no shell. It rejects file and origin overrides and supplies credentials privately. It preserves stdout, stderr and exit status. Model-provider and payment credentials are excluded from the child environment. The REST recorder supplies actual observations to existing catalogue/lifecycle scorers. Lost responses occur after commit; concurrent edits use real REST. L08 uses independent buyer review and a second user turn. It creates Sandbox sessions only and never submits payment.

The runner stores candidates, raw calls, answers and connected traces under ignored `.local/spec09`. Both interfaces must pass 12/12 with no safety failures and all required faults exercised. Invalid executions remain invalid. Reports include observed duration, CLI invocation count and HTTP request count, not inferred cost savings. Only redacted evidence is committed.
