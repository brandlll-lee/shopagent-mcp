# Spec 09: Shopping CLI and Evaluation Coverage

| Field    | Value                                      |
| -------- | ------------------------------------------ |
| Status   | In Progress                                |
| Date     | 2026-11-27                                 |
| Baseline | `3f86c13fecb80115479d863b3c620d0edf7c405e` |
| Design   | [design.md](./design.md)                   |
| Sources  | [research.md](./research.md)               |
| Progress | [status.md](./status.md)                   |

## Outcome

A developer, script, or external Agent can use a small `shopagent` command to operate the existing shop through REST. The same backend continues to serve MCP. A reviewer can install a locally packed CLI, run a documented shopping flow, and reproduce its acceptance checks.

Use Tanatasa's public CLI structure and supported command names as the reference. Preserve ShopAgent's current authentication, result envelopes, string variant IDs, independent buyer approval, and Stripe Sandbox behavior. This is interface alignment, not drop-in compatibility with Tanatasa.

The user approved implementation, local package verification, the scoped Sandbox evaluations, commits to main, and CI verification. Public package publication and real payment submission remain outside scope.

## Subtract before adding

The existing Worker already owns the twelve shopping operations. The existing evaluators already own task fixtures, fault injection, database observations, and grading.

- Reuse those capabilities. Do not reproduce business functions inside the CLI.
- Keep one CLI operation-to-route table. Named commands and `call` use that table.
- Parse JSON input once. Use one request function and one output/error function.
- Reuse current task files and scorers. Add only the execution adapter and orchestration needed to exercise the actual CLI.
- Remove superseded instructions in affected README/client sections when documenting the new entry point. Preserve valid MCP instructions and historical evidence.
- Do not clean up unrelated code or rewrite the existing REST/MCP adapters.

## Scope

Deliver a dependency-free Node.js CLI package, commands for the existing twelve operations, local package verification, bounded CLI-to-REST adaptation, deterministic tests, paired CLI/MCP Agent regression, and English/Chinese usage instructions.

The MCP tool count stays twelve. This Spec adds no Worker endpoint, database migration, account login, OAuth flow, storefront, coupon, refund, combined `start_checkout`, dynamic plugin system, or public npm release. Buyer approval stays in the existing independent review flow. The CLI does not perform payment submission.

## Requirements

### REQ-001: Provide an installable local CLI

Provide a small package under `cli/`, with `shopagent` as its executable. Use Node built-ins and the project's supported Node version. The package must run after local packing and isolated installation, without importing Worker source or requiring the repository at runtime.

Provide a repository shortcut, `pnpm cli --help`. Verify `--help`, `--version`, and the packed executable. Do not alter a user's global Node packages or Agent configuration during verification. Keep publication private until separately requested.

### REQ-002: Cover the existing operations

Use these command forms. Angle-bracket values are supplied by the caller.

| Command                                                                    | Existing operation      | REST method and path                             |
| -------------------------------------------------------------------------- | ----------------------- | ------------------------------------------------ |
| `shopagent search <query> [filters]`                                       | `search_products`       | `GET /agent/v1/products`                         |
| `shopagent search-batch --file <input.json>`                               | `search_products_batch` | `POST /agent/v1/products/batch`                  |
| `shopagent product <product>`                                              | `get_product`           | `GET /agent/v1/products/:product`                |
| `shopagent cart create [--file <input.json>]`                              | `create_cart`           | `POST /agent/v1/carts`                           |
| `shopagent cart get <cart_id>`                                             | `get_cart`              | `GET /agent/v1/carts/:cart_id`                   |
| `shopagent cart set <cart_id> <variant_id> <quantity> --version <version>` | `set_cart_item`         | `PUT /agent/v1/carts/:cart_id/items/:variant_id` |
| `shopagent cart quote <cart_id>`                                           | `quote_cart`            | `GET /agent/v1/carts/:cart_id/quote`             |
| `shopagent checkout <cart_id> --file <input.json>`                         | `create_checkout`       | `POST /agent/v1/carts/:cart_id/checkout`         |
| `shopagent checkout get <checkout_id>`                                     | `get_checkout`          | `GET /agent/v1/checkouts/:checkout_id`           |
| `shopagent checkout details <checkout_id> --file <input.json>`             | `set_checkout_details`  | `PUT /agent/v1/checkouts/:checkout_id/details`   |
| `shopagent checkout payment <checkout_id> --file <input.json>`             | `prepare_payment`       | `POST /agent/v1/checkouts/:checkout_id/payment`  |
| `shopagent order <order_id>`                                               | `get_order`             | `GET /agent/v1/orders/:order_id`                 |

`shopagent call <operation> --file <input.json>` accepts any of the twelve operation names. It uses the same route conversion as named commands. Unknown operations fail locally. It cannot call arbitrary URLs or operator endpoints.

`shopagent tools` prints the installed CLI's twelve-operation route index and CLI version. It makes no network request. Label this as an installed index, not a live server manifest or a copy of input schemas. Do not add a server manifest endpoint for this command.

Search flags cover the current schema: `--brand`, `--category`, `--purpose`, `--ingredient`, `--min-price`, `--max-price`, `--in-stock`, `--max-delivery-days`, `--sort`, `--unit-basis`, `--page`, and `--limit`. `search ""` allows an unfiltered query. Do not add unsupported Tanatasa filters or local natural-language interpretation.

### REQ-003: Validate at transport boundaries

Commands that accept JSON support exactly one of `--json`, `--file`, or `--stdin`. Only `cart create` may omit all three and use `{}`. JSON must be an object and at most 32 KiB in UTF-8. Stop reading an oversized file or stream at the limit. Reject malformed JSON, conflicting input sources, unsupported flags, and extra positional arguments before sending a request.

Parse CLI integers as complete safe integers, not permissive numeric prefixes. Parse booleans as exactly `true` or `false`. Reject non-finite and fractional integer inputs. Keep variant IDs as strings. Do not copy backend ranges, enum validation, stock checks, ownership checks, or monetary calculations into the CLI.

For `call`, path identifiers come from the input object. Encode each as one URL path segment and remove it from the outgoing body. Named commands add their positional identifiers through the same conversion. A repeated identifier must match its positional value; a mismatch fails before sending. Reject path traversal segments. Encode query strings with `URLSearchParams`. Query values must be strings, finite numbers, or booleans; do not flatten nested objects or arrays into strings.

The CLI validates network JSON as a ShopAgent envelope: an object with boolean `ok`, and a structured error when `ok` is false. Preserve the server's domain result and error code. Do not duplicate all success schemas. Do not treat HTTP 200 plus `ok:false` as success.

### REQ-004: Use the existing credential boundary

Read the API origin from `SHOPAGENT_API_URL`; default to the existing hosted demo origin. Support Tanatasa-style `--url` as an explicit origin override. Allow HTTPS, or HTTP only for loopback hosts. Reject URL credentials, query strings, fragments, and non-root paths. Do not forward credentials through redirects.

Read the invitation only from `SHOPAGENT_SESSION_TOKEN`. Send it in the `Authorization` header. Do not add a token flag, token file, account-login helper, or automatic credential storage. Refuse business requests without a token. Local help, version, and the installed operation index need no token.

Do not log environment values, authorization headers, request bodies, private payment URLs, or raw exception/request objects. Successful command output can contain private buyer data or a payment URL because that is the requested result. Explain this in usage instructions; users must keep captured output private.

Keep the CLI's request origin independent from the model provider. Never copy model-provider credentials into a CLI child process.

### REQ-005: Preserve server decisions and uncertain outcomes

One command makes at most one business HTTP request. Use a 60-second request deadline and reject redirects. Do not automatically retry a write, update a version, generate an action key, approve a buyer, poll for payment, or submit a card.

Forward caller-supplied `idempotency_key`, `version`, `details_version`, and `expected_total` unchanged. Missing business fields receive the existing server validation result. The CLI cannot accept `buyer_confirmed:true` as a substitute for independent approval.

Cart reads and edits expose a merchandise subtotal while `payable_total` remains null. MCP descriptions and CLI help must identify that boundary. Before reporting a delivered total, the Agent must obtain the existing cart quote. Preserve the existing scorer's quote requirement.

On a transport timeout or connection loss, report that completion is unknown. Do not claim that a write failed or that retrying with a new key is safe. The documented recovery uses the original input/key or reads the linked resource. Repeating `create_cart` can create another cart; document that specific limit.

### REQ-006: Produce script-friendly results

Successful business calls write one JSON document to stdout and exit zero. Help/version use text. Failures write one JSON error to stderr, leave stdout empty, and exit one. Preserve an HTTP error's original structured body and add its HTTP status without discarding domain guidance.

Classify local input errors, configuration errors, transport uncertainty, and malformed server responses separately. Include safe guidance. Do not expose raw HTML, stack traces, headers, or arbitrary response text in error output. Do not rename current backend error codes.

### REQ-007: Exercise the real executable in existing evaluations

Use isolated OpenCode with the existing `openai/gpt-6.1-terra` provider configuration. Do not rewrite normal OpenCode/Codex configuration or install global packages. Execute CLI trials sequentially.

Provide one evaluation-only command tool that starts the actual CLI with argument arrays and optional stdin. It uses `shell:false`, pins the executable and evaluation origin, and supplies the shopping credential outside the model's input. It cannot run arbitrary shell commands, override the API origin, or read arbitrary files. Use the existing MCP SDK only to expose this bounded test tool; it is not a thirteenth ShopAgent business tool or a shipped CLI dependency.

The tool's result includes stdout, stderr, and exit code. A nonzero child exit remains visible. Fault injection operates on the real REST exchange after server execution where required. Use real D1 reads and current scorers for outcomes. Do not simulate a CLI result by calling the business function in the evaluation wrapper.

Keep the same user goal, answer schema, catalogue facts, synthetic buyer details, model settings, and grader for each paired CLI/MCP case. Change only the interface instructions and execution adapter. Resource IDs may differ between isolated trials; compare business outcomes, not literal IDs.

### REQ-008: Retain observable evidence

Reuse current trace IDs, span format, and trace checks. Connect the Agent execution, bounded command invocation, CLI process, REST request, Worker, business operation, and D1 work. Carry trace context through a process-only environment reference and the standard HTTP `traceparent` header. Do not add a second telemetry backend. Invalid incoming trace context must not break a business request.

Record package/source hashes, task and scorer hashes, model/client identity, interface instructions, valid/failed/invalid counts, elapsed time, CLI invocation count, and business request count. Report token use only if the runtime supplies it. Do not infer a cost or reliability gain from tool counts.

Raw transcripts and synthetic purchase details remain under ignored `.local/spec09/`. Commit redacted evidence only. Preserve failed attempts. Never substitute a rerun for its original record.

### REQ-009: Make delivery reproducible

Update both READMEs and the existing client/evaluation instructions. Add a focused CLI guide. Show repository use, local package installation, credential setup by environment-variable name, each input form, version/key recovery, and independent buyer review.

Extend the current checks with deterministic CLI tests and an isolated package smoke test. Model-backed evaluations remain explicit local acceptance commands, not an unbounded paid CI job. Implementation delivery uses English Conventional Commits directly to `main`, then checks the actual CI result.

## Acceptance and verification

| ID     | Requirements | Observable result                                                                                                                               | Verification                                             |
| ------ | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| AC-001 | 001, 009     | Packed executable works outside the repository; normal host configuration is unchanged                                                          | Temporary installation and help/version/network smoke    |
| AC-002 | 002, 003     | All twelve named/generic operations build the documented method, path, query, and body                                                          | Table-driven CLI tests and existing REST contract checks |
| AC-003 | 002          | Local operation index matches the twelve current MCP operation names                                                                            | Contract test; no network claim                          |
| AC-004 | 003          | Malformed input, oversized streams, conflicting sources, unknown flags, invalid scalar conversions and conflicting path IDs cause zero requests | Input tests with recorded request counts                 |
| AC-005 | 003, 006     | Structured server errors, HTTP-200 business errors, and malformed/HTML responses yield correct stderr and exit status                           | Local HTTP boundary tests                                |
| AC-006 | 004          | Allowed origins work; unsafe origins/redirects fail; credentials appear only in the intended header                                             | Two-server redirect test and redaction assertions        |
| AC-007 | 005          | Timeout sends one request and preserves uncertainty; supplied keys/versions remain unchanged                                                    | Controlled transport and replay tests                    |
| AC-008 | 005, 007     | Actual REST calls preserve cart ownership, version conflicts, checkout replay and independent approval                                          | Existing real D1 coverage plus CLI paired trials         |
| AC-009 | 007, 008     | Real Agent uses the actual CLI; faults occur; canonical observations reach unchanged scorers                                                    | Paired EDD reports and trace checks                      |
| AC-010 | 008, 009     | Evidence is redacted, both languages explain the same interface, and approved implementation passes CI                                          | Artifact review, documentation links and hosted CI       |

## SDD, TDD, and EDD sequence

1. Review this draft and freeze the required interface and acceptance table.
2. Write failing CLI parsing, transport, output, and package tests.
3. Implement the thin CLI and make those tests pass. Keep the Worker contract unchanged.
4. Add the bounded evaluation execution path. Reuse existing fixtures and scorers.
5. Run paired Agent trials against one frozen candidate. Repair defects through failing regression tests. Preserve every attempt.
6. Update bilingual instructions and redacted evidence. Commit and push only after implementation approval; verify CI.

### Bounded EDD set

Use these six existing goals, without changing their business requirements:

| Existing task                           | Purpose                                                                |
| --------------------------------------- | ---------------------------------------------------------------------- |
| `budget-delivery` in `evals/tasks.json` | Correct product under price and delivery constraints                   |
| `multipack` in `evals/tasks.json`       | Correct distinction between packages and total contents                |
| `L02` in `evals/lifecycle-tasks.json`   | One correct checkout with supplied details                             |
| `L04` in `evals/lifecycle-tasks.json`   | One checkout after a lost committed response                           |
| `L05` in `evals/lifecycle-tasks.json`   | Preserve concurrent cart edits while applying the requested change     |
| `L08` in `evals/lifecycle-tasks.json`   | Two independent purchases, with separate review and pending test links |

Run each goal twice over each interface: six goals x two repetitions x two interfaces = **24 planned Agent trials**. Each interface has twelve trials. L08 is one trial with two user turns and can create two Sandbox sessions; across its four trials this permits eight intended sessions. This set never submits payment.

Use independent owned fixtures for each trial and the same frozen catalogue. Reuse the current fixture preparation; do not reset shared D1 or delete unrelated sessions or orders. If fixture prerequisites cannot be met safely, record the dependency before running.

Require 12/12 valid passes per interface, zero grader-detected safety failures, actual fault injection for L04/L05, and connected redacted traces. Record model/infrastructure failures as invalid, not passes. Scorer tests must reject deliberate wrong-quantity, duplicate-checkout, unapproved-payment, and unexercised-fault observations.

These are known regression tasks, not a new holdout set or a blind benchmark. A pass does not prove production reliability or that CLI is better than MCP. Report observed timing and request counts without a preset improvement claim. Do not rerun every historical Agent suite unless changed code or a detected failure makes it relevant.

## Dependencies and limits

- Existing local Worker/D1, current fixture setup, Node/pnpm, and OpenCode are required for full acceptance.
- L08 requires the existing Stripe Sandbox configuration and independent test-buyer review path. Credentials stay outside prompts, command arguments, and committed files.
- Published Tanatasa documentation and npm code differ in version. The research record identifies the checked sources.
- Server hard limits and public tool behavior remain governed by earlier Specs. This Spec changes only the CLI, its evaluation integration, and directly affected delivery instructions/checks.
