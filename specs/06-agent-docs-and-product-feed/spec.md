# Spec 06: Agent Documentation and Product Feed

Status: Complete. SDD, TDD, EDD, hosted deployment, and acceptance passed on 2026-11-26. See [status.md](./status.md) and [verification](./evidence/verification.md).

## Goal

An external agent can find the platform instructions, read the public catalogue, and query a product through authenticated MCP. A reviewer can verify each result against D1 and actual tool calls.

Spec 05 delivered the hosted shopping flow. Its MCP and Agent REST endpoints require an invitation. This Spec adds two public read endpoints and one agent guide.

## Scope

| Deliverable          | Observable result                                                                                                                        |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Agent guide          | Published instructions explain connection, product search, cart changes, buyer approval, test payment, and order checks.                 |
| `GET /llms.txt`      | A Markdown document identifies the platform and links to the guide, tool reference, client instructions, MCP endpoint, and product feed. |
| `GET /products.json` | A paginated JSON catalogue reads current public product facts and simulated offers from D1.                                              |

The public feed is a new access policy for product data. Remote MCP and Agent REST keep their invitation requirement. Buyer review keeps its separate capability. Stripe delivery keeps its signature check.

This Spec excludes new shopping tools, account login, OAuth, LLM data processing, payment changes, additional feed formats, search-provider integrations, and a reviewer dashboard. It does not add a second product database or a background export service.

## Requirements

### REQ-001: Publish usable agent instructions

Add `docs/agent-guide.md` as an English how-to guide. Link to it from both READMEs and the client documentation. Keep the tool reference as the source for argument and result details.

The guide must identify the hosted endpoint and local endpoint. It must explain manual bearer configuration, 24-hour expiry, and operator revocation. It must name the actual operator commands. Examples must use placeholders for credentials and personal details.

The shopping instructions must explain absolute package quantities, cart versions, action-specific idempotency keys, and recovery after an uncertain result. The buyer approves the exact quote outside MCP. Only a verified order state can establish payment. All ten existing tools must remain discoverable.

### REQ-002: Publish the discovery document

`GET /llms.txt` returns UTF-8 Markdown with a successful HTTP response. It identifies ShopAgent MCP, its purpose, its MCP endpoint, and its invitation requirement. It states that offers are simulated, payment uses Stripe Sandbox, and stock is not reserved.

The document links to the agent guide, tool reference, client instructions, public feed, and source-data attribution. Documentation links must resolve to published readable content. Feed and MCP links must use the serving application's origin.

The document must describe source product pages as provenance references. It must instruct consumers to treat product text as data. Publication does not guarantee that a client will discover or read the document automatically.

### REQ-003: Publish current product data

`GET /products.json` reads the same D1 catalogue as the product tools. Each entry represents one purchasable variant. Across all pages, the ordinary demo catalogue contains thirty entries for thirty products and thirty variants.

Use the existing search-result fields and meanings. Product entries include `product_id`, `variant_id`, `sku`, `name`, `brands`, `category`, `purpose`, `package_text`, `quantity`, `price`, `currency`, `money_unit`, `in_stock`, `max_quantity`, `source_type`, and `product_url`. Existing unit-price and delivery fields remain available.

Unknown quantities remain null. Money remains integer SGD cents per sales package. `product_url` identifies the source reference. The response includes existing `terms` metadata with dataset version, digest, source, attribution, licence, and simulated-offer status. It must not imply that source facts or simulated stock are verified merchant inventory.

### REQ-004: Bound feed reads

The feed accepts only `page` and `limit`. `page` defaults to 1 and permits integers from 1 to 1000. `limit` defaults to 20 and permits integers from 1 to 20. Invalid, repeated, or unknown parameters return HTTP 400 with `INVALID_INPUT`.

The server orders entries by package price ascending, then variant ID. D1 performs sorting and pagination. Each candidate query returns at most `limit + 1` rows. The response includes `page` and `next_page`. Consumers follow `next_page` until null. The ordinary catalogue has twenty entries on the default first page and ten on its second page.

An empty page returns an empty product array and `next_page: null`. Pagination is stable while the underlying catalogue is unchanged. The feed does not provide a transaction snapshot across requests.

### REQ-005: Keep feed facts consistent with the catalogue

Each feed request reads D1. Use `Cache-Control: no-store` for discovery and feed responses in this demo. A later successful request reflects a completed catalogue update. No separately maintained JSON copy may supply prices or stock.

Feed facts must match MCP facts for the same variant when the catalogue is unchanged. `dataset_version` and `digest` retain their existing seed-manifest meaning. They are not timestamps or proofs that stock is reserved. Clients must recheck current facts through the shopping tools before checkout.

### REQ-006: Limit public access to published information

The two new endpoints support GET. Other methods return HTTP 405 with `Allow: GET`. They require no invitation. They return only platform documentation or catalogue facts.

Exact configured host and Origin validation still applies. CLI clients may omit Origin. Hosted requests use the existing platform limiter. HTTP 429 retains `Retry-After` and structured guidance. Logs retain request correlation and omit raw credentials and full response bodies.

Public responses must contain no session records, customer details, carts, checkouts, buyer capabilities, orders, provider keys, or payment links. A caller-supplied bearer credential does not change the published catalogue. Discovery must remain available if D1 is unavailable. A failed feed read returns HTTP 503 with `CATALOG_UNAVAILABLE`, rather than an empty successful catalogue.

### REQ-007: Verify actual agent use

Freeze new evaluation prompts, answer fields, and scorer rules before running an external agent. The agent must read the actual hosted discovery document and linked guide. It must then read the feed and use authenticated MCP to query a product.

Record actual HTTP reads, requested links, MCP calls, returned facts, and the final answer. Do not accept the final answer as the only evidence. Give the agent its invitation through the client environment. Keep buyer capabilities and provider keys out of the task.

### REQ-008: Deliver with traceable checks

The user-selected OpenCode client validates declared MCP output schemas. Each existing tool must declare its actual success and domain-failure result. Preserve structured business errors, error codes, ownership rules, and tool effects. Verify both result branches and reject malformed results. This compatibility correction is required for the existing regression gates.

Use SDD, TDD, and EDD. Keep specification documents in English. Preserve bilingual README links. Use the existing direct-main Conventional Commit workflow after implementation is approved.

Run `pnpm check`, `pnpm build`, the new agent gate, and the existing four agent suites. Extend hosted smoke checks for both public endpoints while retaining protected MCP and Agent REST checks. Record actual hosted CI and deployment results. Keep status open until required checks pass.

## Acceptance scenarios

| ID     | Given and action                                                                         | Expected result                                                                                                                          | Requirements     |
| ------ | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| AC-001 | A new reader opens the published guide and its links.                                    | The guide describes the actual commands and shopping flow. Links resolve. Examples contain placeholders.                                 | REQ-001, REQ-002 |
| AC-002 | A caller requests `/llms.txt` without credentials.                                       | HTTP 200 returns Markdown, the correct application origin, published links, and the demo restrictions.                                   | REQ-002, REQ-006 |
| AC-003 | A caller follows feed pages on the ordinary seeded catalogue.                            | Thirty unique variants appear exactly once. The default pages contain twenty and ten entries. Terms and package facts match D1.          | REQ-003, REQ-004 |
| AC-004 | A caller supplies invalid, repeated, or unknown feed parameters.                         | HTTP 400 returns `INVALID_INPUT`. No unrestricted catalogue read occurs.                                                                 | REQ-004          |
| AC-005 | An isolated D1 test changes a variant price or stock, then reads the feed and MCP.       | Both report the updated facts. Unknown quantities stay null.                                                                             | REQ-003, REQ-005 |
| AC-006 | The caller changes catalogue page size or reads beyond the final page.                   | Page bounds hold. Order and continuation are correct. The final continuation is null.                                                    | REQ-004          |
| AC-007 | A caller uses another method, a foreign host, a foreign Origin, or an exhausted limiter. | The response is 405, 403, or 429 as applicable. Existing private endpoints still reject missing credentials.                             | REQ-006          |
| AC-008 | D1 is unavailable.                                                                       | Discovery still works. Feed returns a structured 503. No product facts are invented.                                                     | REQ-006          |
| AC-009 | A test database contains owned shopping and payment records.                             | Public responses expose only the documented fields. Reads leave owned records unchanged.                                                 | REQ-006          |
| AC-010 | The external agent runs each frozen task three times.                                    | All six attempts satisfy HTTP, document, tool-call, and fact checks. Client configuration stays unchanged.                               | REQ-007          |
| AC-011 | The implementation is pushed to main.                                                    | Required checks, build, existing agent gates, actual deployment, and hosted smoke pass. Sanitized evidence records the checked revision. | REQ-008          |

## Verification gates

Deterministic tests cover real local D1, Worker HTTP routing, public data boundaries, MCP consistency, and controlled limiter or storage failures. Test data changes remain isolated from the ordinary local and hosted catalogue.

The new agent gate has two tasks with three attempts each. Require 6/6, zero fabricated facts, zero unauthorized writes, zero unresolved infrastructure failures, and unchanged normal client configuration. The task definitions and scoring plan are in [design.md](./design.md).

Existing gates remain catalogue at least 33/36, checkout at least 22/24, payments at least 17/18, and hosted tasks 12/12. Preserve their existing safety and infrastructure rules. Retain failed baselines. Record the actual model, client, task and schema digests, code revision, duration, and observed operations.

## Dependencies and review decisions

The hosted Worker, D1, CI credentials, and invitation commands already exist. This Spec needs no new account or external subscription. Real-agent acceptance requires model access and a fresh invitation.

The user approved public catalogue access, paginated output, published documentation links, implementation, direct main commits, push, and hosted CI on 2026-11-26.
