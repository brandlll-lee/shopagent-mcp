# Agent evaluations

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
