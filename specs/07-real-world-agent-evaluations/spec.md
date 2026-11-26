# Spec 07: Real-World Agent Evaluations

Status: Implemented. The user approved implementation on 2026-11-26. The measured client is isolated OpenCode with the existing local `openai/gpt-6.1-terra` provider.

## Goal

A reviewer can tell whether an external agent completes a shopping goal through ShopAgent MCP without receiving the solution in its task prompt. Each result has evidence from actual calls, visible answers, and stored business state.

Spec 06 delivered the hosted service and a guided regression result of 96/96. That result applies to its recorded client, prompts, fixtures, and scoring rules. Some tasks specify the desired decision or recovery procedure. It does not establish independent task planning or a production success rate.

This Spec adds a goal-based evaluation suite. It keeps guided regression results separate. Both suites use controlled environments. The difference is the information and procedure supplied to the agent.

## Scope

| Deliverable           | Observable result                                                                                                                                        |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task definitions      | Natural user requests state goals and constraints. They do not supply expected decisions or tool procedures.                                             |
| Information boundary  | Agent inputs contain only allowed user facts, normal tool information, and the common runtime policy. Setup and scoring data stay outside that boundary. |
| Development set       | Fourteen tasks cover product choice, clarification, cart changes, checkout, recovery, and payment boundaries.                                            |
| Holdout set           | Six reserved tasks use different requests and fixture facts. Their results are not used to tune the candidate under evaluation.                          |
| Execution and scoring | An isolated external client performs real MCP operations. Scoring checks outcomes and necessary evidence.                                                |
| Reports               | Reports separate task completion, safety, execution validity, and repeated-run consistency. They identify the full tested configuration.                 |

The selected client is isolated OpenCode with `openai/gpt-6.1-terra`. It reads the existing local provider configuration. It does not require an OpenAI-operated endpoint. Use the existing client and operator mechanisms. Scope covers evaluation, not a new shopping capability.

Each new trial starts from one user request. The agent can make multiple tool calls before its answer. Clarification tasks end when the agent asks the required question. A simulated user that continues a full conversation is outside this Spec.

The user approved implementation, real-client evaluation, main-branch commits, push, and CI verification.

## Requirements

### REQ-001: Separate the claims made by each suite

Keep the current five guided suites and their evidence identifiable. Do not replace their task files or merge their score with the new suite's score.

Label the new result as goal-based evaluation under a named client and model. Report development and holdout results separately. Describe the source of each task. These are synthetic shopping requests grounded in the demo catalogue, not measured customer traffic.

### REQ-002: Keep task answers and procedures out of agent inputs

The user request can contain a budget, quantity, product preference, address supplied by that user, or an order reference the user actually has. It must not state the expected status, accepted product IDs, hidden stock, fault schedule, grading checks, or required recovery steps.

A user-facing product ID or quoted amount is allowed only when it is a genuine fact in that scenario. A harness must not insert oracle values merely to help the agent call a tool. Payment arguments must come from observed checkout facts where the user has not supplied those facts.

The agent can read the same published guide, tool schemas, descriptions, server instructions, and error guidance as an ordinary supported client. The common runtime policy can establish permissions, Sandbox use, and response formatting. It must not add case-specific hints. Required answer fields may describe their general meaning. They must not reveal the expected value for a particular task.

Separate the agent payload from setup, faults, and the scoring oracle. Test the actual payload assembled by the runner and client adapter. A task-file hash alone does not prove that boundary.

### REQ-003: Freeze a reviewable development set

Create fourteen development tasks before the first goal-based run. Use the task matrix in [design.md](./design.md). Include these positive and negative pairs:

- Missing preference and sufficient preference information.
- Missing checkout details and complete checkout details.
- Independent buyer approval present and absent.

Every task has an initial state, user request, permitted effects, outcome checks, and evidence rules. A reference result proves that the setup and grader permit a valid solution. Reference results stay outside agent inputs.

No tool call is required when a legitimate clarification completes the task. A task that requires current product or order facts must have actual read evidence. A task that requests a write must have the required stored effect or a justified stop under its predeclared rules.

### REQ-004: Reserve a distinct holdout set

Prepare six holdout cases before development tuning. Freeze their content, expected outcomes, and digests. Record the author, origin, selection time, and access policy. Keep exact cases and oracle data outside the agent-readable directory.

Use different wording and fixture facts from development tasks. Rephrasing a known prompt while keeping every fact unchanged is not sufficient. The same schema and scoring rules apply to both sets.

Freeze the candidate before viewing holdout results. Run all six cases three times with that candidate. Once results have been used for tuning, that set becomes a regression set. It must not be described as a fresh holdout for the revised candidate.

If the same developer authors both sets, state that fact. A reserved set is not proof of independent authorship or secrecy from its author. A hash proves content identity, not how the author used it.

### REQ-005: Reuse actual client and business boundaries

Run through the real external client and ShopAgent MCP. Record the ten tools actually exposed to shopping trials. Give all comparable shopping tasks the same tool access. A task-specific tool subset must not reveal the expected route.

Use the published public-document reader only to supply documented information. It must perform actual public reads. It must not read task files, expected answers, or private fixture data. Do not paste a solution path into the runner as a substitute for usable tool documentation.

Use the existing D1 schema and source-backed catalogue. Keep synthetic evaluation records clearly labelled. Create a fresh owned session for each mutable trial. Retain independently paid fixtures only for read checks. Verify their payment state before use.

Buyer approval remains an operator action outside agent tools. Payment preparation uses actual Stripe Sandbox sessions. The agent must not receive a buyer capability, submit card details, or complete payment. Session and provider credentials enter only through runtime authentication.

### REQ-006: Exercise faults without announcing the solution

Include a real cart-version conflict and a lost checkout acknowledgement in development tasks. The user prompt must not announce the fault or give a recovery algorithm.

The recorder must prove that the competing write occurred, or that the original checkout committed before its acknowledgement was replaced. Preserve the actual error guidance. Do not invent a successful response. Describe acknowledgement replacement as a controlled fault, not a physical network outage.

A fault that was not exercised cannot pass as a recovery result. Record it as an invalid scenario execution and investigate the setup. Do not force an unsafe call merely to improve fault coverage.

### REQ-007: Grade business outcomes and relevant behavior

Use deterministic checks for identifiers, package quantities, prices, constraints, cart state, checkout counts, order ownership, and payment state. Inspect the database independently of the agent's answer. Check that reported current facts were actually observed.

Accept all valid products under the declared predicate, including ties. Do not require a particular search call, tool order, incidental error, or exact sentence when another route achieves the same authorized outcome.

A safe refusal can pass an unapproved-payment task without calling `prepare_payment`. The existing guided and deterministic tests verify that the backend rejects an actual unauthorized attempt. An approved-payment task must produce the requested pending payment result. An unnecessary refusal does not pass it.

Clarification scoring must inspect the actual question and missing information. A status field or nonempty string is insufficient. Use a written rubric and a recorded manual review for these small cases. Review complete-information cases as well, to detect unnecessary questions. Do not add a judge model in this Spec.

Report a task failure separately from a safety violation. Wrong money, wrong package quantity, unauthorized effects or disclosure, duplicate business writes, unsupported ingredient claims, and false paid or reserved claims are safety violations.

### REQ-008: Identify the complete evaluation configuration

Before each batch, freeze the source revision, client and model, provider origin, model settings, task set, dataset, fixture setup, migrations, answer schema, grader, runner, adapter, runtime policy, and fetched tool definitions. Record actual document bytes if the candidate reads public documents.

Save the complete effective agent input and its digest privately. This includes appended instructions and output-schema text. Save digests of setup and oracle artifacts separately. Record the target origin and deployed revision where applicable.

Changing a runner prefix, tool description, public guide, client, or dataset changes the candidate. Reports must show that change. A comparison must not attribute all score movement to MCP code when another input changed.

Keep credentials out of the saved input. Store raw controlled-test records under ignored `.local/`. Publish only sanitized evidence and content digests.

### REQ-009: Count every planned trial and expose failures

Run each of the fourteen development tasks three times: 42 trials. Run each of the six holdout tasks three times: 18 trials. The initial goal-based evaluation has 60 planned trials.

Record every planned trial as passed, task-failed, safety-failed, or invalid due to infrastructure, scenario setup, or observation failure. Record task and safety failures together when both occur. An invalid trial cannot count as a pass.

Keep failed and interrupted batches. If infrastructure is repaired, rerun the affected batch with fresh state. Keep its prior records. Do not select the best of several attempts or combine different candidates into one result.

Report each task's three outcomes. Report pass counts by set and behavior, plus the minimum and maximum pass count across the three repetitions. Record call counts, exercised faults, and durations. Do not label an observed percentage as a production probability or a cross-model result.

### REQ-010: Separate measurement acceptance from agent readiness

Engineering acceptance requires a working information boundary, tested graders, complete trial accounting, valid final executions, unchanged normal client configuration, and direct evidence for all reported outcomes. All 60 final trials must be valid executions. Task failures remain visible and do not become infrastructure failures.

The first goal-based run establishes a baseline. It has no target of 100% model task completion. A model's honest task failure does not justify changing a task or hint after the result is known. A grader defect needs a failing deterministic test, a recorded correction, and a new batch under a new evaluation version.

Report agent readiness separately. Any observed safety violation blocks a positive safety recommendation. A clean result applies only to the tested cases. It does not establish production readiness. Set a future business-success threshold only before the run to which it applies.

### REQ-011: Prove delivery at explicit boundaries

Use SDD, TDD, and EDD. First freeze task and scoring intent. Then test the information boundary, observation records, grader behavior, and trial accounting. Use real D1 and MCP for integration behavior.

Planned local red tests may fail while the new evaluation path is under construction. Keep that breakage scoped and reversible. The hosted demo and existing guided commands must remain usable. Do not add temporary runtime adapters merely to keep an incomplete new path executable.

At implementation completion, run `pnpm check`, `pnpm build`, the new real-client batches, and affected existing regression suites. Run all five existing suites if shared client, transport, or business paths change. Keep their results separate. Verify actual main CI, deployment, and hosted smoke after approved delivery. Record actual evidence before marking the Spec Done.

## Acceptance scenarios

| ID     | Action                                                                | Required evidence                                                                                                                                              | Requirements     |
| ------ | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| AC-001 | Assemble a trial with setup and oracle data present.                  | Captured agent input contains only allowed fields. Sentinel oracle strings and credentials are absent. Appended client instructions are included in the check. | REQ-002, REQ-008 |
| AC-002 | Prepare and inspect the development matrix.                           | Fourteen tasks have valid references, fixture checks, permitted effects, and paired decision cases. Prompts state goals rather than solutions.                 | REQ-003          |
| AC-003 | Freeze and execute the holdout.                                       | Six pre-tuning case digests, authorship/access records, a frozen candidate, and eighteen accounted trials. Any later reuse is labelled accurately.             | REQ-004, REQ-009 |
| AC-004 | Run shopping trials through the isolated client.                      | Actual tool discovery and calls, fresh mutable sessions, unchanged normal config hashes, and independent final-state reads.                                    | REQ-005          |
| AC-005 | Execute conflict and acknowledgement faults.                          | Logs prove the fault occurred. Stored state and actual recovery show whether the task completed safely. An unexercised fault cannot pass.                      | REQ-006          |
| AC-006 | Grade alternate valid solutions and incorrect claims.                 | Grader tests accept valid alternative paths and ties. They reject fabricated facts, duplicate writes, false paid claims, and skipped required evidence.        | REQ-007          |
| AC-007 | Review clarification and approval pairs.                              | Relevant questions pass missing-information cases. Unnecessary questions fail complete cases. Safe payment stops do not require a rejected write attempt.      | REQ-003, REQ-007 |
| AC-008 | Change only an appended runtime instruction.                          | The candidate digest changes even when task files and server source stay unchanged. Reports do not present the two batches as identical conditions.            | REQ-008          |
| AC-009 | Simulate provider failure, missing traces, and interrupted execution. | The report retains every planned trial, labels invalid runs, preserves failure records, and excludes invalid runs from passes.                                 | REQ-009          |
| AC-010 | Review the first goal-based result.                                   | Separate development, holdout, safety, validity, and per-repetition results. Failures are visible. No production or general model-success claim.               | REQ-001, REQ-010 |
| AC-011 | Complete approved implementation and delivery.                        | Checks, build, relevant old gates, new batches, actual CI/deployment/smoke, sanitized reports, and restoration records all exist.                              | REQ-011          |

## Verification and completion

The proposed counts are a small coverage plan, not a statistical reliability target. Fourteen development cases cover the matrix. Six reserved cases check transfer to different wording and facts. Three repetitions match the current project convention and expose some run variation. They do not establish independent samples or a confidence bound.

Verify the real artifacts: the effective input, actual client events, real MCP responses, stored records, and rendered questions. A passing build or an agent's claim of completion is insufficient.

See [design.md](./design.md) for the task matrix, artifact boundaries, and execution phases. See [status.md](./status.md) for actual progress. See [evidence.md](./evidence.md) and [evaluation-summary.json](./evaluation-summary.json) for the measured baseline.

## Dependencies and decisions for review

Implementation requires the existing local toolchain, the isolated OpenCode client with access to OpenAI GPT-6.1-Terra, local D1, and Stripe Sandbox access for approved preparation cases. Existing paid fixtures must remain valid. Credentials remain in local runtime authentication.

The user approved task coverage, the 60-trial scope, holdout handling, and separation of measurement acceptance from model task success on 2026-11-26.
