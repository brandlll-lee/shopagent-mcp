# Spec 05 Status

| Field                   | Value                                                                                                                            |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Status                  | In Progress                                                                                                                      |
| Updated                 | 2026-11-26                                                                                                                       |
| Implementation revision | Pending                                                                                                                          |
| Blockers                | Account authorization and GitHub Secret are configured. Final regression, CI deployment and acceptance evidence are in progress. |

## Tasks

- [x] Define requirements, boundaries, test seams and acceptance.
- [x] Add expiring/revocable invitations and remote HTTP boundary with red/green tests.
- [x] Add remote operator commands and platform rate limiting with tests.
- [x] Provision remote D1, Worker, secrets and actual Stripe endpoint.
- [x] Add gated deployment and post-deploy smoke checks to GitHub Actions.
- [ ] Run deterministic checks and existing 78-attempt EDD regression.
- [ ] Run real remote Inspector, Codex, buyer browser, signed payment and replay checks.
- [ ] Publish sanitized evidence, update bilingual docs, commit/push and verify actual hosted CI.

## Verification

The hosted Worker serves HTTPS with separate D1 and thirty products. Inspector discovered ten tools. An independently approved hosted Stripe Sandbox payment received its direct signed webhook and reads PAID for SGD 15.80. The local token transfer file was deleted after GitHub Secret setup. Deterministic checks passed on retry after a temporary Windows Miniflare startup failure. Remaining release and evaluation checks are in progress.
