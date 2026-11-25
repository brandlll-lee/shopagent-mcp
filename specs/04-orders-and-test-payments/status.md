# Spec 04 Status

| Field                   | Value                                                                 |
| ----------------------- | --------------------------------------------------------------------- |
| Status                  | In Progress                                                           |
| Updated                 | 2026-11-26                                                            |
| Implementation revision | Not committed                                                         |
| Blockers                | None. Sandbox credentials and signed delivery are configured locally. |

## Tasks

- [x] Define scope, contracts, test seams, acceptance and fixed evaluation cases.
- [x] Add payment quotes and independent buyer review using red/green tests.
- [x] Add durable owner-scoped orders and Stripe idempotent recovery using red/green tests.
- [x] Add signed webhook processing with atomic deduplication and payment-state checks.
- [x] Add two tools, matching REST, browser review and safe traces.
- [ ] Run migrations, regression tests, real browser, Inspector and restart checks.
- [ ] Run fixed external-agent suites and actual Stripe Sandbox acceptance.
- [ ] Update bilingual guides, publish sanitized evidence, push batches and verify hosted CI.

## Verification

Actual hosted Stripe Sandbox payment passed: SGD 15.80, signed delivery, and owner-scoped PAID read. Deterministic checks and fixed external-agent suites are in progress. Completion remains pending evidence and hosted CI.
