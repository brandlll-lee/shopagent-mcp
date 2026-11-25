# Spec 05 Status

| Field                   | Value                                                              |
| ----------------------- | ------------------------------------------------------------------ |
| Status                  | Complete                                                           |
| Updated                 | 2026-11-26                                                         |
| Implementation revision | eb1c5e564abeb0cecfb096f85d3242d7c84384fc                           |
| Hosted validation       | GitHub Actions 45703935825: check, deploy, and remote smoke passed |
| EDD                     | Catalogue 36/36, checkout 24/24, payments 18/18, hosted 12/12      |
| Evidence                | [Verification](./evidence/verification.md)                         |

## Tasks

- [x] Define English requirements, boundaries, test seams, and acceptance.
- [x] Add expiring/revocable invitations and remote HTTP boundary with red/green tests.
- [x] Add remote operator commands and platform rate limiting with tests.
- [x] Provision remote D1, Worker, secrets, and actual Stripe endpoint.
- [x] Add gated deployment and post-deploy smoke checks to GitHub Actions.
- [x] Pass deterministic checks and existing 78-attempt EDD regression.
- [x] Pass real remote Inspector, Codex, buyer browser, signed payment, and replay checks.
- [x] Publish sanitized evidence and update bilingual setup and recovery instructions.

## Verification

The HTTPS Worker uses a separate D1 with thirty source-backed products and variants. Inspector discovered all ten tools and read the paid order. An independent buyer browser approved the quote and completed the hosted Stripe Sandbox payment. Direct signed notification produced PAID for SGD 15.80. Replayed delivery retained one event and one order. Original-action replay recovered that order. Reseeding retained its session, cart, checkout, approval, order, and event.

Remote Codex tasks passed 12/12 on the ordinary catalogue. The first contract baseline scored 9/12 because denied-read answers repeated a supplied order ID. The per-process prompt now specifies null inaccessible-order fields. Frozen tasks, schema, and scorer are unchanged. Both reports are retained.

All four suites preserved normal Codex configuration. The GitHub deployment Secret is configured. The temporary local API-token file was deleted. Repository and trace samples contain no matched real private values. Final documentation and evidence are delivered by direct commits to main.
