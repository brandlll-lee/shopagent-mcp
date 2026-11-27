# Shopping CLI Design

## Execution paths

```text
Terminal or script
  -> shopagent command
  -> argument / JSON boundary
  -> one operation-to-route table
  -> HTTP request
  -> existing Worker REST adapter
  -> existing business function
  -> D1 / Stripe Sandbox

External Agent acceptance
  -> isolated OpenCode
  -> bounded run_shopagent_cli evaluation tool
  -> actual shopagent child process
  -> REST fault recorder
  -> the same Worker and business functions
```

Production CLI calls REST directly. The command tool and fault recorder exist only in evaluation. Neither replaces the executable or backend with a simulation.

## Package and file reach

Use `cli/package.json`, `cli/bin/shopagent.mjs`, and `cli/test/cli.test.mjs`. This follows Tanatasa's dependency-free Node CLI and the repository's existing `.mjs` scripts. Keep the executable importable for tests and expose a small `run` entry point. Test the executable as a subprocess as well as testing pure request construction.

Use one file until a concrete implementation need justifies splitting it. Do not add a command framework, SDK package, workspace migration, TypeScript build pipeline, or bundled Worker code. Declare the existing supported Node range. Set a package `bin` entry for `shopagent`; keep public publication out of scope. A local pack must include every runtime file.

| Area                                                         | Planned reach                                                                                        |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `cli/`                                                       | Package metadata, command parser, route conversion, request/output boundary, Node tests              |
| Root `package.json`                                          | Repository CLI shortcut, CLI tests, local packing smoke as part of checks                            |
| `scripts/opencode_client.py` and its tests                   | Small process-only configuration path for the bounded CLI evaluation tool; keep current MCP behavior |
| Evaluation bridge under `scripts/`                           | Start the real executable with fixed origin, environment and executable; collect process outcomes    |
| Existing catalogue/lifecycle runners and `evals/` tests      | Reuse fixtures, oracles and fault behavior; add only CLI adapter support and paired orchestration    |
| `.github/workflows/ci.yml`                                   | Change only if existing `pnpm check` cannot cover deterministic CLI/package checks                   |
| READMEs, `docs/clients.md`, `docs/cli.md`, `evals/README.md` | Current installation, usage, evaluation and recovery instructions                                    |
| `specs/09-shopping-cli/`                                     | Requirements, design, source record, progress and later evidence                                     |

No migration, provider integration, Worker route, or business-service rewrite is planned.

## One route map, one conversion

The CLI contains route metadata only: operation name, HTTP method, and path placeholders. Both a named command and `call` produce `{operation, arguments}`. One function then constructs `{method, path, query, body}`.

Example:

```text
shopagent cart set C V 2 --version 3
  -> set_cart_item({cart_id: C, variant_id: V, quantity: 2, version: 3})
  -> PUT /agent/v1/carts/<encoded-C>/items/<encoded-V>
     body: {quantity: 2, version: 3}
```

`C` and `V` in this example are symbols, not usable fixture IDs. The server validates actual UUIDs and catalogue IDs.

The operation registry is not another business schema. A contract test compares its names and paths with the existing MCP and REST behavior. `tools` serializes the installed registry. It must explicitly identify its local source and CLI version. A missing remote manifest does not justify a new endpoint or a synthetic live response.

## Boundary ownership

| Boundary                 | Validation and handling                                                                                            | Owner                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------ | ------------------------ |
| Command text / JSON      | Argument count, supported switches, mutually exclusive sources, 32 KiB object input, scalar syntax, path placement | CLI                      |
| Environment / origin     | Valid origin, required invitation, safe header construction                                                        | CLI                      |
| Network response         | HTTP status, valid JSON result envelope, safe local error classification, deadline, redirect rejection             | CLI                      |
| Business request         | Field schemas, stock, prices, ownership, versions, keys, approval and lifecycle transitions                        | Existing Worker/services |
| Stored or provider state | D1 constraints, stored snapshot validation, Stripe responses, signed events                                        | Existing implementation  |

Do not validate the same parsed CLI object again between internal functions. Do not transplant stock or payment rules into request-building code. Existing server checks stay because a remote client is not trusted. This Spec does not remove existing validation merely to reduce line count.

## Errors and process behavior

Use stdout only for the successful requested result. Preserve server JSON. Help/version are the documented text exceptions. Use stderr for one structured failure and set exit code one.

Local classes are `cli_input_error`, `cli_configuration_error`, `transport_uncertain`, and `server_response_error`. HTTP business errors preserve the backend body and its code, with an HTTP status field. `ok:false` is a failure even under HTTP 200. Do not log raw server text on a malformed response.

The CLI performs no automatic write retry and generates no action keys. Timeout does not mean rollback. Server state remains authoritative. User instructions explain exact replay, resource lookup, and the non-idempotent `create_cart` boundary.

Cart reads and edits return a merchandise subtotal, not a delivered total. MCP descriptions, CLI help and usage documentation identify `quote_cart` as the source for a delivered total. This changes interface guidance only; the quote calculation, response schemas and graders stay unchanged.

## Evaluation adapter

Expose `run_shopagent_cli` only in the CLI trial's isolated test connection. Its input contains an argument array and optional JSON stdin. This is execution input, not a new shopping API schema. It runs a fixed absolute executable with `shell:false`. Disable file input and origin overrides in this adapter; use synthetic inline/stdin payloads for evaluation. The shipped CLI still supports files for trusted terminal use.

Build the child environment from required OS/Node values, the fixed test origin, the scoped shopping invitation, and trace context. Exclude provider credentials, Cloudflare credentials, Stripe secrets, unrelated host variables and review capabilities. Do not inherit the entire parent environment. No caller-supplied executable, working directory, credential, or environment is accepted.

The real CLI sends REST through a loopback recorder. It preserves upstream status and JSON unless injecting the selected transport fault. For L04, let the server commit and observe that result before dropping the response. For L05, execute the existing competing edit against D1-backed REST. Record that the fault occurred.

Convert observed REST operations into the existing scorer record shape: operation, business arguments, observed result and committed result where applicable. Canonicalization happens in the recorder, not from parsing the model's claimed actions. Keep CLI stdout, stderr and exit code as separate process evidence. Unit-test this conversion against the same route fixtures used for the CLI.

Reuse the existing catalogue scorer for its two goals and the lifecycle scorer for its four goals. Reuse fixture and observation helpers; do not copy them into another suite. Add a small paired runner if current entry points cannot express the selected mix. Avoid a generic transport/plugin framework.

Only interface help changes between paired runs. CLI trials expose the bounded command tool; MCP trials expose the existing shopping tools. The user goals and business oracles stay fixed. Preserve both transcripts. The CLI evaluation does not claim that unrestricted shell access was tested.

## Trace path

The evaluation tool creates the command/process span using the current trace format. It supplies the parent context through `SHOPAGENT_TRACEPARENT` in the child environment. The CLI validates this optional standard context and forwards it as `traceparent`; it never treats it as business input. An invalid value is omitted. Normal terminal calls without this context still receive the Worker's current request trace behavior.

The recorder creates the request span and forwards context to the Worker. Keep existing D1 and payment span collection. Link L08's independent review in the same way as the current lifecycle suite. Add no telemetry service or logging of request payloads.

## Verification and cleanup

Use Node's test runner for CLI boundaries and a local HTTP test server for exact request assertions. Exercise real D1 through the existing integration suite and selected actual-CLI Agent trials. Include a package installation smoke test in an isolated prefix so imports cannot accidentally resolve against the repository.

Fixtures belong to each trial's owner. Record those IDs and remove only their test state through the existing cleanup order. Preserve unrelated D1 data and prior evidence. Keep raw files and package-test directories in ignored `.local/spec09/` or an OS temporary directory. Public reports contain no buyer records, credentials, action keys, or private payment URLs.

## Completion

Complete the requirements and acceptance table in `spec.md`. Record exact commands and results in `status.md`. Publish no success claim for an unexecuted check. Stop once the agreed checks pass; do not add a storefront, login or extra tools during this delivery.
