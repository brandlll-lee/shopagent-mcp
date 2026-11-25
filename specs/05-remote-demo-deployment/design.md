# Spec 05 Design

## Boundaries

Keep the stateless MCP handler and existing shared services. Add request-boundary policy at the Worker entry point. HTTPS APP_URL identifies the invited remote environment. Local loopback development retains its current catalogue access. Remote MCP and Agent REST require a session bearer credential; browser review uses its independent capability; Stripe delivery uses its signature.

Add nullable expires_at and revoked_at columns to sessions. New operator-created sessions use a 24-hour expiry. Resolution checks expiry and revocation. Remote resolution also requires a bounded lifecycle, so pre-existing unbounded local credentials cannot become remote invitations. Database ownership remains the authorization source.

Use a dedicated remote Wrangler configuration with its own D1 binding, APP_URL, platform limiter and required secret names. Actual resource IDs and the public application origin are not secrets. Keep values in local ignored files or platform secrets. Do not move local customer/session/payment rows to the remote database.

## Operator and release paths

Share the small Wrangler SQL execution boundary between session creation, revocation and buyer-review commands. Defaults target local D1. An explicit remote target selects the demo configuration and --remote. Validate IDs and origin before execution. Use restricted temporary SQL files for local execution. Use remote query execution for selected rows. Operator SQL contains identifiers and token digests. It contains no bearer or buyer capability. Remove temporary files afterward. Print private output only to the operator.

Provision D1 and the Worker, configure Sandbox secrets, register the endpoint and deploy before acceptance. Stripe's cloud endpoint has its own signing secret. Local CLI signing secrets remain local. Store the endpoint ID in an ignored operator receipt and publish only safe acceptance metadata.

GitHub Actions keeps the existing check job. A dependent serialized deployment job uses a scoped API token from GitHub Secrets and the account ID in the demo configuration. Apply additive migrations, deploy and run public health/protocol smoke checks. Initial catalogue seeding is an explicit provisioning action. Keep Worker rollback separate from database recovery.

## Test seams

Test session lifecycle through real D1 and public HTTP/MCP entry points. Test remote host/origin and health through the exported Worker. Use a controlled limiter only at the platform binding seam. Test operator arguments and SQL target through the process boundary. Exercise real remote provisioning, Inspector, Codex, review browser and Stripe separately.

The existing 78 real-agent attempts remain local regression gates. Remote acceptance uses frozen tasks on the ordinary thirty-product catalogue and isolated invited sessions. It must not wipe the catalogue, reset other sessions or publish credentials. Retain failed baselines. Buyer approval and hosted test card submission are independent operator/browser actions.

## Official references

- https://developers.cloudflare.com/agents/model-context-protocol/guides/remote-mcp-server/
- https://developers.cloudflare.com/d1/get-started/
- https://developers.cloudflare.com/workers/configuration/secrets/
- https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
- https://developers.cloudflare.com/workers/wrangler/ci-cd/
- https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/
- https://docs.stripe.com/api/webhook_endpoints/create
- https://modelcontextprotocol.io/specification/latest/basic/authorization

Verified with Exa and browser research on 2026-11-26. Tanatasa supports guest checkout. Email account linking is not required for the demo shopping flow.
