# Spec 08 Research and External Baseline

## Sources and method

Research date: 2026-11-26. Use official sources for contract facts. Exa and Agent Browser were used to read Tanatasa's public guide. GitHub CLI was used to inspect its public repository. Direct HTTP requests checked MCP discovery and product reads. A later controlled test used the published CLI source and MCP to create guest carts and unpaid checkout resources.

| Source                                                                               | Purpose                                                          |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| [Tanatasa agent guide](https://tanatasa.sg/ai-agent-docs)                            | Human-readable flow, ownership, revisions, and recovery          |
| [Markdown guide](https://tanatasa.sg/ai-agent-docs.md)                               | Machine-readable workflow and current limits                     |
| [Tool manifest](https://tanatasa.sg/agent/v1/tools)                                  | Tool input schemas, methods, and routes                          |
| [OpenAPI](https://tanatasa.sg/agent/v1/openapi.json)                                 | REST input and response definitions                              |
| [Public repository](https://github.com/tanatasa-ai/tanatasa)                         | CLI source, examples, tests, and contract-drift checks           |
| [CLI source](https://github.com/tanatasa-ai/tanatasa/blob/main/cli/bin/tanatasa.mjs) | Request construction, identity headers, output, and retry policy |
| [API reference](https://github.com/tanatasa-ai/tanatasa/blob/main/docs/api.md)       | Documented key and version semantics                             |
| [Published CLI](https://www.npmjs.com/package/@tanatasa/cli)                         | Distribution version used for the external test                  |

The repository `main` revision inspected was `a378971848d2cd0ef55d1aa9248c3d924766c546`, dated 2026-10-31. The npm latest version inspected was `@tanatasa/cli@1.2.0`, published 2026-11-01. The npm source includes `buy` and `search-batch`; the inspected GitHub CLI file does not. Use the actual transport/schema response when older prose differs.

The inspected public repository exposes CLI and documentation. It does not expose the transaction backend. Public response identity is observable. Internal row counts, lock SQL, isolation, and concurrent guarantees are not observable from this test.

## Discovery findings

- The full `https://tanatasa.sg/mcp` endpoint advertised seventeen tools through actual `tools/list`.
- The catalogue endpoint advertised three: `search_products`, `search_products_batch`, and `get_product`.
- The REST manifest listed eighteen operations. `set_cart_coupon` remains in that manifest but is omitted from the advertised MCP list.
- The MCP server accepted Streamable HTTP requests with protocol version `2025-06-18`.
- Tool descriptions specify prerequisites, result meaning, and next actions. Input schemas reject unknown fields. Tool annotations describe read/write and idempotency properties.
- Search results expose structured content, text content, current facts, interpreted filters, pagination, and next-action guidance.
- An invalid search price string returned a structured `invalid_input` result with `isError:true` and the failing field.
- None of the seventeen advertised tools declared `outputSchema` in the inspected response. OpenAPI success responses used a general object shape. ShopAgent will retain its stronger typed result schemas.

## Controlled write test

The user requested a CLI/MCP idempotency test. The test used the official published CLI 1.2.0 source in an isolated invocation and direct MCP requests. All credentials were generated for this test, retained in process memory, and omitted from output. Existing client/provider configuration was not used or changed.

The test sent fourteen HTTP requests in sequence. It created two guest carts containing the same one-unit variant and two unpaid checkout resources. It supplied no buyer contact/address data. It did not invoke payment preparation, email, cancellation, or any live payment. Guest data was left to the merchant's documented expiry; the test did not delete server records.

The [sanitized observation record](./evidence/tanatasa-idempotency.json) contains response field names and identity comparisons. It contains no actual guest credential, private resource link, action key, customer data, or resource ID value.

| Experiment                                                                        | Observed behavior                                                |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| CLI checkout with no action key                                                   | HTTP 422, `invalid_input`                                        |
| CLI creates checkout A with key A                                                 | Success; `details_version:0`; `payment_status:awaiting_customer` |
| CLI repeats the exact request and key                                             | Same returned checkout and order identifier values               |
| MCP repeats the CLI action and key                                                | Same returned identifier values across transports                |
| MCP reuses key A with changed expected total                                      | `idempotency_conflict`                                           |
| MCP uses key B on the same locked cart                                            | `cart_locked`; no second checkout returned                       |
| MCP reads the cart                                                                | Cart checkout linkage identifies checkout A                      |
| CLI creates another cart with identical items; MCP checks it out with a fresh key | Different cart, checkout, and returned order identifiers         |

This is a sequential contract test, not a concurrency or provider-fault test. Matching response IDs do not prove internal database row counts. Returning an order identifier before payment does not prove a paid order or a charge. The external test was not an LLM evaluation: the test program generated and retained the keys.

## Rules to reproduce

1. Give each independent shopping session an explicit cart ID.
2. Use absolute quantities and cart versions.
3. Check a successful key replay before rejecting a locked cart.
4. Reject changed arguments for a bound key.
5. Reject a new checkout key on an already locked cart.
6. Allow identical product contents in independent carts.
7. Track a separate details revision for buyer contact/address edits.
8. Keep payment-link preparation separate from verified payment.

Tanatasa documents draft edits, payment freezes, and provider recovery. Those behaviors were read, not exercised in the write test. ShopAgent must prove its own implementation through TDD and Sandbox acceptance.

## Declared project differences

| Tanatasa public design                          | ShopAgent Spec08 decision                                                                |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Public browsing and guest-shopping tokens       | Keep existing invited shopping access and bearer ownership                               |
| MCP `guest_token` and `account_token` arguments | Keep credentials outside model arguments                                                 |
| `buyer_confirmed:true` supplied by the caller   | Require the existing independent browser approval                                        |
| Integer variant IDs                             | Retain current source-backed string variant IDs                                          |
| Checkout response includes an order identifier  | Create the payment order only when payment preparation begins                            |
| Combined `start_checkout` and feed adapter      | Limit this change to explicit cart/checkout operations                                   |
| Website edits can invalidate a draft            | Provide a defined, tested item-revision transition through our item operation            |
| Current published tools omit output schemas     | Keep explicit success and failure output schemas                                         |
| Caller supplies the action key                  | Same public responsibility; do not claim model-generated keys are intrinsically reliable |

Cart locking is a business constraint. It is not a replacement for a stable operation key. Neither mechanism proves that two external requests express one human intention.

## TypeScript standards

The user explicitly requested [TypeScript best practices](https://github.com/cursor/plugins/blob/main/pstack/skills/typescript-best-practices/SKILL.md). Its instruction says: “Apply the **type-system-discipline** principle skill first.” That referenced [skill](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-type-system-discipline/SKILL.md) and [boundary discipline](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-boundary-discipline/SKILL.md) were also read.

The design therefore requires schema-derived types, validated semantic IDs, discriminated lifecycle states, exhaustive transitions, object arguments, boundary parsing, real D1 tests, and structured diagnostics. Existing Zod and platform libraries are sufficient. This drafting task changes no TypeScript source and claims no implemented compliance result.

## Trace design sources

Reviewed on 2026-11-27. These sources define trace propagation and span relationships. They do not establish implemented compliance in ShopAgent.

| Source                                                                                                    | Applied requirement                                                                         |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [W3C Trace Context](https://www.w3.org/TR/trace-context/)                                                 | Validate `traceparent` and propagate trace and parent identifiers across HTTP boundaries.   |
| [OpenTelemetry traces](https://opentelemetry.io/docs/concepts/signals/traces/)                            | Record timed spans with parents, outcomes, and links for asynchronous operations.           |
| [Technical writing](https://github.com/cursor/plugins/blob/main/pstack/skills/technical-writing/SKILL.md) | Keep requirements, design, and status separate. Use concrete fields and checkable outcomes. |
| [Unslop](https://github.com/cursor/plugins/blob/main/pstack/skills/unslop/SKILL.md)                       | Use direct language and remove unsupported claims.                                          |

The current code creates `request_id` in `src/index.ts` and logs business operations in `src/catalog/execute.ts`. The evaluation recorder groups calls in `scripts/run-goal-evals.py`. It does not propagate a shared task trace into the Worker. This is the concrete gap addressed by REQ-012.

Use W3C version `00` trace propagation and structured JSON artifacts for the planned implementation. Do not describe this format as an OTLP exporter or claim full OpenTelemetry SDK integration.
