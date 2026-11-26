# Spec 07 Status

| Field                   | Value                                                                                  |
| ----------------------- | -------------------------------------------------------------------------------------- |
| Status                  | In progress                                                                                  |
| Updated                 | 2026-11-26                                                                             |
| Implementation revision | Not started                                                                            |
| Baseline revision       | `a2e69d27dff7ab11478635668ee4c371e94f28a2`                                             |
| Blockers                | OpenCode OpenAI transport returns HTTP 401. Credential repair is pending. |
| Requirements            | [spec.md](./spec.md)                                                                   |
| Design                  | [design.md](./design.md)                                                               |

## Tasks

| Task                                                      | State    | Completion condition                                                                                                    |
| --------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------- |
| Inspect the existing evaluation inputs and scoring        | Complete | The draft identifies appended hints, actual-state checks, guided fault rules, and client isolation.                     |
| In progress requirements and acceptance                         | Complete | Stable requirement/scenario IDs define the goal-based input boundary, outcome scoring, and honest reporting.            |
| In progress design and coverage                                 | Complete | Fourteen development cases, six reserved cases, phases, callers, evidence, and cleanup are defined.                     |
| Review and approve implementation                         | Complete  | Approved by the user. OpenCode with OpenAI GPT-6.1-Terra is required.                    |
| Freeze cases, rubrics, input policy, and holdout artifact | Pending  | Approved artifacts and digests exist before model execution.                                                            |
| Implement runner and graders through TDD                  | Pending  | Relevant red/green tests and real D1/MCP checks pass. All affected callers remain usable.                               |
| Run development evaluation                                | Pending  | Forty-two trials are accounted for. Effective inputs and actual outcomes are recorded. Failed batches remain available. |
| Run frozen holdout and manual reviews                     | Pending  | Eighteen reserved trials are accounted for under one candidate. Questions and qualified answers have recorded reviews.  |
| Run release checks and affected regression gates          | Pending  | Full checks/build and required existing suites pass. New task failures remain accurately reported.                      |
| Publish evidence and deliver                              | Pending  | Approved commits are on main. Actual CI/deployment/smoke and cleanup pass. Results and limits are visible.              |

## Verification

| Check                                | Result  | Evidence                                                                                                                                                                                                                      |
| ------------------------------------ | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source and instruction review        | PASS    | Existing runners, client adapter, schemas, scorers, Spec 06, and both requested skills were read.                                                                                                                             |
| In progress content, formatting, and links | PASS    | Four English Markdown files checked. All 21 local links resolve. Eleven requirement IDs, eleven scenario IDs, fourteen development cases, and the 60-trial arithmetic agree. `pnpm format:check` and `git diff --check` pass. |
| New deterministic tests              | NOT RUN | Implementation has not started.                                                                                                                                                                                               |
| New goal-based model runs            | NOT RUN | The proposed 60 trials have not run.                                                                                                                                                                                          |
| New main CI and deployment           | NOT RUN | This request creates local draft documents only.                                                                                                                                                                              |

The existing 96/96 result belongs to Spec 06's guided conditions. This draft makes no claim about the new suite's score or production readiness.
