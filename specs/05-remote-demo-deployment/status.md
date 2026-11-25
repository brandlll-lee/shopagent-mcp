# Spec 05 Status

| Field                   | Value                                                                                                                 |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Status                  | In Progress                                                                                                           |
| Updated                 | 2026-11-26                                                                                                            |
| Implementation revision | Pending                                                                                                               |
| Blockers                | Cloudflare OAuth is waiting for user authorization. A scoped deployment API token is needed for hosted deployment CI. |

## Tasks

- [x] Define requirements, boundaries, test seams and acceptance.
- [ ] Add expiring/revocable invitations and remote HTTP boundary with red/green tests.
- [ ] Add remote operator commands and platform rate limiting with tests.
- [ ] Provision remote D1, Worker, secrets and actual Stripe endpoint.
- [ ] Add gated deployment and post-deploy smoke checks to GitHub Actions.
- [ ] Run deterministic checks and existing 78-attempt EDD regression.
- [ ] Run real remote Inspector, Codex, buyer browser, signed payment and replay checks.
- [ ] Publish sanitized evidence, update bilingual docs, commit/push and verify actual hosted CI.

## Verification

No Spec 05 cloud acceptance is claimed. Spec 04 is the checked baseline. Local implementation continues while Cloudflare authorization is pending.
