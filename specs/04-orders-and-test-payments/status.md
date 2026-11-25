# Spec 04 Status

| Field                   | Value                                                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Status                  | In Progress                                                                                                             |
| Updated                 | 2026-11-26                                                                                                              |
| Implementation revision | Not committed                                                                                                           |
| Blockers                | Actual Sandbox payment requires the user's test credentials and webhook delivery setup. Local implementation continues. |

## Tasks

- [x] Define scope, contracts, test seams, acceptance and fixed evaluation cases.
- [ ] Add payment quotes and independent buyer review using red/green tests.
- [ ] Add durable owner-scoped orders and Stripe idempotent recovery using red/green tests.
- [ ] Add signed webhook processing with atomic deduplication and payment-state checks.
- [ ] Add two tools, matching REST, browser review and safe traces.
- [ ] Run migrations, regression tests, real browser, Inspector and restart checks.
- [ ] Run fixed external-agent suites and actual Stripe Sandbox acceptance.
- [ ] Update bilingual guides, publish sanitized evidence, push batches and verify hosted CI.

## Verification

All Spec 04 checks: NOT RUN. Spec 03 is the delivered baseline. No actual payment or approval acceptance is claimed.
