# Spec 06 Status

| Field                   | Value                                                                      |
| ----------------------- | -------------------------------------------------------------------------- |
| Status                  | In Progress                                                                |
| Updated                 | 2026-11-26                                                                 |
| Implementation revision | Not started                                                                |
| Baseline revision       | `4988d428f65978d351b4354586f56073341413e4`                                 |
| Blockers                | None. Full implementation and direct-main delivery approved on 2026-11-26. |
| Requirements            | [spec.md](./spec.md)                                                       |
| Design                  | [design.md](./design.md)                                                   |

## Tasks

| Task                                                  | State    | Completion condition                                                                  |
| ----------------------------------------------------- | -------- | ------------------------------------------------------------------------------------- |
| Draft requirements, contracts, acceptance, and design | Complete | English documents define public access, feed bounds, data sources, and verification.  |
| Review scope                                          | Complete | The user approved the full Spec 06 scope on 2026-11-26.                               |
| Freeze new evaluation tasks and scorer rules          | Pending  | Two tasks, answer fields, and 6/6 gate are committed before real-agent execution.     |
| Add the agent guide and document links                | Pending  | The guide matches current behavior. Both READMEs link to it.                          |
| Implement discovery through TDD                       | Pending  | Red and green evidence covers origin, links, GET behavior, and access boundaries.     |
| Implement the feed through TDD                        | Pending  | Real D1 tests cover shared facts, bounded pages, input errors, updates, and privacy.  |
| Run deterministic and agent gates                     | Pending  | Checks and build pass. New tasks pass 6/6. Existing gates retain their rules.         |
| Verify published links and hosted behavior            | Pending  | Actual reads and MCP calls prove the documented flow. Hosted smoke passes.            |
| Publish evidence and deliver to main                  | Pending  | Sanitized reports, Conventional Commits, push, CI, and cloud deployment are verified. |

## Verification

| Check                                                  | Result  | Evidence                                                                                              |
| ------------------------------------------------------ | ------- | ----------------------------------------------------------------------------------------------------- |
| Draft consistency with current catalogue and HTTP code | PASS    | Requirements and design use existing schemas, service pagination, and invitation rules.               |
| Documentation format and local links                   | PASS    | Biome formatted all four affected documents. Sixteen local links resolve. Git whitespace checks pass. |
| New runtime tests                                      | NOT RUN | Implementation has not started.                                                                       |
| New real-agent attempts                                | NOT RUN | Prompts and scorer are planned.                                                                       |
| Existing agent regression gates                        | NOT RUN | Spec 06 has no runtime changes.                                                                       |
| Hosted CI and deployment for Spec 06                   | NOT RUN | This request prepares local draft documents.                                                          |

Spec 05 is the delivered baseline. Spec 06 acceptance remains open until all required checks complete.
