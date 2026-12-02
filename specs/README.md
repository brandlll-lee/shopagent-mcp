# ShopAgent MCP Specifications

Reference date: 2026-11-26.

This project uses SDD, TDD, and EDD. This document defines the project conventions. Write all specification documents in English.

## Direct delivery to main

This project has one developer. Commit and push approved changes directly to `main`. Use English Conventional Commit titles and detailed English bodies. Reference the relevant Spec in each major implementation commit.

Run the required local checks before pushing. Check the real GitHub Actions result after pushing. Update the Spec status with the checked revision and evidence.

## Directories and numbering

Create one Spec directory for each major change before implementation starts.

Use an increasing number and a clear English kebab-case name. Start at `01`. Use at least two digits. Keep assigned numbers stable. Spec numbers identify changes, not GitHub items.

The following tree shows the naming convention:

```text
specs/
├── README.md
├── 01-bootstrap-mcp-server/
│   ├── spec.md
│   └── status.md
├── 02-product-catalog/
│   ├── spec.md
│   └── status.md
└── 03-catalog-query-and-checkout/
    ├── spec.md
    ├── design.md
    └── status.md
```

## Specifications

| Spec                                          | Scope                                                                                | Status record                                       |
| --------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------- |
| [01](./01-bootstrap-mcp-server/spec.md)       | Local MCP server foundation                                                          | [Status](./01-bootstrap-mcp-server/status.md)       |
| [02](./02-product-catalog/spec.md)            | Source-backed catalogue and product tools                                            | [Status](./02-product-catalog/status.md)            |
| [03](./03-catalog-query-and-checkout/spec.md) | Database search ordering and pagination, cart operations, and checkout summaries     | [Status](./03-catalog-query-and-checkout/status.md) |
| [04](./04-orders-and-test-payments/spec.md)   | Independent buyer approval, orders, Stripe Sandbox payments and signed notifications | [Status](./04-orders-and-test-payments/status.md)   |

Spec [05](./05-remote-demo-deployment/spec.md) delivers the invited remote demo. See its [status](./05-remote-demo-deployment/status.md).

Spec [06](./06-agent-docs-and-product-feed/spec.md) adds agent documentation, public discovery, and a product feed. See its [design](./06-agent-docs-and-product-feed/design.md) and [status](./06-agent-docs-and-product-feed/status.md).

Spec [07](./07-real-world-agent-evaluations/spec.md) implements goal-based shopping evaluations, reserved cases, and outcome evidence. See its [design](./07-real-world-agent-evaluations/design.md) and [status](./07-real-world-agent-evaluations/status.md).

Spec [08](./08-purchase-lifecycle/spec.md) delivers independent carts, durable checkout identity, cart locks, checkout revisions, twelve shopping tools, and end-to-end traces. See its [design](./08-purchase-lifecycle/design.md), [research](./08-purchase-lifecycle/research.md), and [status](./08-purchase-lifecycle/status.md).

Spec [09](./09-shopping-cli/spec.md) delivers a thin shopping CLI over the existing REST API and paired CLI/MCP evaluation coverage. See its [design](./09-shopping-cli/design.md), [research](./09-shopping-cli/research.md), [evidence](./09-shopping-cli/evidence.md), and [status](./09-shopping-cli/status.md).

Spec [12](./12-price-change-evaluation/spec.md) defines cart accuracy and price-change approval evaluations. See its [design](./12-price-change-evaluation/design.md) and [status](./12-price-change-evaluation/status.md).

Major changes include new capabilities, tool contract changes, business rule changes, and changes to data models, permissions, or payments. Continue to use the same Spec for follow-up commits within that change. Use a new number for an independent major change.

## spec.md: requirements and acceptance

Each specification contains:

1. **Goal and context:** identify the user, problem, and expected outcome.
2. **Scope:** list the capabilities and boundaries of this change.
3. **Requirements:** use stable IDs such as `REQ-001`. Each requirement describes observable behavior.
4. **Interface and business constraints:** define the relevant inputs, outputs, states, permissions, and errors.
5. **Acceptance scenarios:** use stable IDs such as `AC-001`. Describe the precondition, action, and expected result. Reference the related requirements.
6. **Verification plan:** map scenarios to tests, evaluations, or manual checks. Define the pass conditions.
7. **Open issues and dependencies:** record actual issues that affect delivery.

Requirements describe system behavior. Put implementation details in the technical design.

Add `design.md` for changes across modules, important data changes, or complex external integrations. Record the implementation plan and the necessary design basis there.

Example acceptance scenario:

```markdown
### REQ-001: Keep order state consistent for duplicate payment events

The system must identify payment events that it has already processed.

### AC-001: Receive the same payment event twice

- Requirement: REQ-001.
- GIVEN: The system has processed a valid payment event.
- WHEN: The system receives that event again.
- THEN: The order stays paid, and the business write occurs once.
- Verification: A webhook integration test checks the response and database state.
```

## status.md: progress and evidence

Maintain the following fields:

| Field                   | Content                                                     |
| ----------------------- | ----------------------------------------------------------- |
| Status                  | Current delivery state                                      |
| Updated                 | Date of the latest update                                   |
| Implementation revision | Checked implementation commit                               |
| Blockers                | Current blockers and the conditions to clear them           |
| Tasks                   | Tasks in dependency order, each with a completion condition |
| Verification            | Actual checks, commands, results, and commit references     |

Use these states:

| State       | Condition                                                                                      |
| ----------- | ---------------------------------------------------------------------------------------------- |
| Draft       | Requirements are being prepared.                                                               |
| Ready       | Scope and acceptance conditions are clear. Implementation dependencies are resolved.           |
| In Progress | Implementation or acceptance work is in progress.                                              |
| In Review   | Implementation and required checks are ready for a final review.                               |
| Done        | Changes are on `main`. Acceptance conditions pass, hosted CI passes, and evidence is complete. |

Record blockers in `Blockers`. Maintain task progress only in `status.md`. If the task list becomes large, move it to `tasks.md` and link to it.

Use `PASS`, `FAIL`, and `NOT RUN` for check results. Evaluation reports record the model, dataset, tool contract, and code revision as applicable. Keep checks that have not run marked `NOT RUN`.

## SDD, TDD, and EDD workflow

1. Read this guide and the affected specifications and code.
2. Create the numbered directory. Write `spec.md` and `status.md` first.
3. Define acceptance conditions. Add a technical design when needed. Check that the requirements, design, and tasks agree.
4. Write business behavior tests first. Confirm that they fail because the target behavior is missing. Then implement and run them.
5. For changes that affect agent use, define evaluation tasks, scoring, and pass conditions before comparing results.
6. Check the code, tests, and documents against all acceptance conditions. Record evidence and resolve gaps within scope.
7. Commit and push to `main`. Check hosted CI. Update the status with the delivery result and evidence.

SDD defines delivery behavior. TDD verifies deterministic code. EDD verifies how an agent uses tools to complete tasks.

Verify documentation and bootstrap changes through their deliverables. Run agent evaluations according to the affected behavior. Check tool calls and observable results. For orders and payments, also check the final database state.

Completion depends on the Spec and actual verification results. Stop when those conditions are met.

## Requirement changes

When requirements change during implementation, update the Spec first. Then update the design, tasks, and verification.

For an independent major change to a delivered capability, create a new Spec. Reference the affected requirements and define the new behavior. Keep older directories as delivery context.

## Official references and research findings

These references support the separation of requirements, design, tasks, and verification. Two-digit numbering, `status.md`, and the state names are project conventions.

- [GitHub Spec Kit Quickstart](https://github.github.com/spec-kit/quickstart.html): the streamlined workflow uses specify, plan, tasks, implement, and converge. Check completeness after implementation.
- [Spec Kit: Evolving specifications](https://github.com/github/spec-kit/blob/main/docs/how-to/evolving-specs.md): update related artifacts when requirements change. Code verifies intent but does not replace requirements.
- [OpenSpec: spec-driven schema](https://openspec.dev/docs/schemas/spec-driven): separate the reason for a change, behavior specifications, design, and tasks. Each requirement needs a testable scenario.
- [Kiro: Requirements-First](https://kiro.dev/docs/specs/feature-specs/requirements-first/): define requirements and acceptance conditions before design and tasks. Describe events and expected behavior.

This project applies these principles through a lightweight workflow. Its directory format does not claim compatibility with those tools' CLI formats.
