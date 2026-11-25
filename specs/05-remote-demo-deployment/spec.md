# Spec 05: Remote Demo Deployment

## Goal

Let an invited reviewer connect an external MCP client and complete a verified Stripe Sandbox shopping flow through Cloudflare. The demo must keep working while the developer's computer is off.

## Scope

Deploy the existing ten-tool Worker and matching REST services. Use a separate remote D1 catalogue, expiring operator-issued credentials, independent buyer review, an actual Stripe webhook destination, bounded access, correlated logs, deployment checks, and remote acceptance evidence. Keep local development available. All offers and payments remain simulated or Sandbox-only.

Account login, email, OAuth automatic authorization, real payments, inventory reservation, shipping fulfillment, and additional shopping tools are outside this Spec. Invited clients configure their bearer token manually. This is not an implementation of the MCP OAuth authorization flow.

## Requirements

- REQ-001: Keep numbered English specification, design, status, and evidence documents. Use vertical SDD/TDD/EDD delivery and direct Conventional Commits to main.
- REQ-002: Deploy one named demo Worker over HTTPS with an explicit application origin and a separate remote D1 binding. Preserve local configuration. Initialize all migrations and thirty source-backed products/variants remotely. Repeated ordinary catalogue seeding must preserve sessions, carts, reviews, orders, and events.
- REQ-003: Accept only the configured remote authority and origin. CLI clients may omit Origin. Reject other Host/Origin values before business execution. Keep current local host rules. Provide a public bounded health response with application version and no customer/configuration data.
- REQ-004: Protect remote MCP discovery/calls and all remote Agent REST operations with a valid session credential. Store only its digest. New operator-issued sessions expire after 24 hours. Provide explicit operator revocation. Existing local sessions may retain their current lifecycle. Expired/revoked credentials cannot authorize remote operations. Preserve owner-scoped cart and order checks.
- REQ-005: Extend operator session and buyer-review commands with an explicit remote target. Bind remote commands to the configured demo database and origin. Remote grants must use cloud data and HTTPS links. Keep secrets out of arguments, Git, application logs, and public evidence. Keep buyer confirmation separate from MCP.
- REQ-006: Configure Stripe test API and endpoint-specific signing secrets as Worker Secrets. Register a real Sandbox HTTPS webhook destination for completed and expired checkout events. Use the remote APP_URL for new payment return URLs. Keep raw-body signature verification, exact facts, atomic event deduplication, terminal paid state, and original-action replay.
- REQ-007: Apply platform rate limiting to remote API and review traffic with bounded stable actor keys. Return structured 429 and retry guidance. Keep signed Stripe delivery outside the interactive request limiter. Document that platform counters are approximate and do not enforce business uniqueness.
- REQ-008: Keep safe request/operation/event correlation. Verify cloud logs omit bearer tokens, buyer capabilities, Stripe keys, action keys, contact/address, and payment URLs. Provide useful 401, 403, 429 and unavailable responses without disclosing private configuration.
- REQ-009: Extend GitHub Actions so checks and build gate deployment. Use scoped Cloudflare credentials in GitHub Secrets. Apply reviewed migrations; ordinary releases do not reset demo data. Run post-deploy health and protocol smoke checks. Serialize deployments. Document Worker rollback and separate D1 recovery.
- REQ-010: Preserve all existing deterministic tests and the three fixed agent suites: catalogue 36 attempts, checkout 24, payments 18, with their existing gates and scorer rules. Add remote boundary, expiry/revocation, limiter, operator-target and release checks at public seams. Controlled platform fixtures belong to deterministic tests only.
- REQ-011: Freeze remote client tasks before real-agent execution. Verify actual hosted MCP discovery and calls through Inspector and an isolated Codex process. Verify unauthenticated and cross-owner rejection, independent buyer approval, actual hosted test payment, directly delivered signed event, duplicate-event handling and paid-order read. Use isolated evaluation sessions. Retain acceptance orders and publish sanitized evidence. Preserve normal Codex configuration.
- REQ-012: Update bilingual README and English tool/client/deployment/evaluation guides. Record exact code revision, model/client, task/schema digests, observed calls, cloud deployment ID, actual CI and acceptance outcomes. Keep status In Progress while any required cloud check is unavailable. Never substitute dry-run or a local proxy for remote acceptance.

## Acceptance

| ID     | Observable outcome                                                                             | Verification                                                |
| ------ | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| AC-001 | Local work and a real remote Worker use separate data; ordinary reseed preserves owned records | Local D1 tests and real cloud SQL checks                    |
| AC-002 | Exact remote host/origin pass; forged host/origin fail; health exposes only status/version     | Worker HTTP tests and remote smoke                          |
| AC-003 | Missing, expired and revoked tokens fail; independent owners remain isolated                   | Real D1 and MCP/REST tests; cloud client tasks              |
| AC-004 | Remote operator commands create expiring cloud credentials and private HTTPS reviews           | Operator command tests and actual remote execution          |
| AC-005 | Real remote review, hosted test payment and direct signed notification produce owned PAID      | Actual browser, Stripe and cloud evidence                   |
| AC-006 | Duplicate notifications and uncertain retries preserve one order and its paid state            | Existing signed-event tests and real remote replay          |
| AC-007 | Remote request limit produces 429 without blocking signed Stripe delivery                      | Controlled platform boundary tests and cloud configuration  |
| AC-008 | Safe cloud traces link request, tool, order and event                                          | Log assertions and actual cloud trace sample                |
| AC-009 | Hosted CI gates a real deployment, then runs health/protocol smoke                             | Actual GitHub Actions and cloud deployment result           |
| AC-010 | Existing deterministic and fixed agent gates pass                                              | Test and real-agent reports, with failed baselines retained |
| AC-011 | Frozen remote tasks pass with actual tool and durable state evidence                           | Real isolated Codex and Inspector                           |
| AC-012 | English specifications, bilingual setup and recovery instructions are current                  | Delivery review                                             |

## Dependencies

The user supplies Cloudflare account authorization and a scoped CI deployment token. Existing local Stripe test credentials authorize Sandbox configuration only. Actual card submission uses the official test card. Account authentication and any required billing decisions belong to the account owner. Implementation and deterministic tests continue while account setup is pending.
