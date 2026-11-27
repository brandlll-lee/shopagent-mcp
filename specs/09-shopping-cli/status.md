# Spec 09 Status

| Field | Value |
| --- | --- |
| Status | In Progress |
| Updated | 2026-11-27 |
| Baseline revision | `3f86c13fecb80115479d863b3c620d0edf7c405e` |
| Implementation revision | In progress |
| Requirements | [spec.md](./spec.md) |
| Design | [design.md](./design.md) |
| Sources | [research.md](./research.md) |
| Dependencies | Existing local Worker and evaluation/provider/Sandbox access |

## Current delivery

Drafted the CLI interface, boundary ownership, package scope, evaluation adapter, acceptance cases and paired trial count. Read the two requested design principles and Tanatasa's official CLI documentation and published package source. Reviewed the current REST adapters and evaluation execution path.

The user approved full implementation and scoped Sandbox evaluation. Preserve the existing Spec06 working-tree edit.

## Implementation sequence

| Step | Completion condition | State |
| --- | --- | --- |
| Review requirements | User approves command scope, differences and acceptance set | Complete |
| Freeze candidate inputs | Six task IDs, oracles, interface instructions and model settings recorded | Not started |
| TDD | Parsing, route, credential, uncertainty, process and package tests fail for the missing behavior | Not started |
| CLI | Named commands and generic calls use one verified REST path | Not started |
| EDD adapter | Bounded tool executes the actual CLI and reuses existing observations/scorers | Not started |
| Acceptance | Twelve valid passes per interface; required fault and trace checks pass | Not started |
| Documentation | English/Chinese instructions and local installation are verified | Not started |
| Delivery | Approved commits reach main; actual CI passes; redacted evidence linked | Not started |

## Verification

| Check | Result |
| --- | --- |
| Draft links, command/route coverage, IDs, scope and planned trial arithmetic | PASS: four English files; local links resolve; twelve current operations covered; nine requirements mapped to ten acceptance cases; six source goals exist; 24 planned trials |
| CLI deterministic tests | NOT RUN |
| Isolated packed installation | NOT RUN |
| Existing integration checks | NOT RUN |
| Paired Agent trials: 6 goals x 2 repetitions x 2 interfaces | NOT RUN; 24 planned |
| Main-branch CI for implementation | NOT RUN |

Draft checks validate the plan only. They do not establish runtime behavior. Record implementation failures and subsequent repairs separately when implementation starts.
