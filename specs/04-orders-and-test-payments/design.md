# Spec 04 Design

## Evaluation compatibility

The checkout evaluation answer is a cart summary. Its `merchandise_subtotal` and `payable_total` refer to the current cart fields. The separate `checkout.payment_quote.payable_total` belongs to buyer review and payment preparation. Output-schema descriptions must name these sources. Keep the original task prompts and scorer rules. Retain the ambiguous-schema baseline and its hashes before a clarified-schema rerun.

## Boundaries and sequence

A: quote and independent buyer approval. B: durable orders and Stripe adapter. C: signed events, adapters, documentation and agent acceptance. Each slice starts with a failing behavior test. Preserve the existing cart totals and old snapshots. New checkout snapshots add optional payment_quote and review_path fields.

## Storage and concurrency

Add buyer_reviews keyed by checkout, token digest, snapshot digest, expiry, and confirmed_at. A local CLI creates a fifteen-minute review grant. It outputs a private fragment link only to the operator. Browser requests exchange that capability directly with the service. Approval checks current cart version and canonical catalogue facts in the same conditional SQL write.

Add payment_orders with owner, unique checkout ID, scoped unique key digest, fingerprint, frozen snapshot JSON, snapshot digest, expected total, creation time, state, Stripe session ID/URL/expiry, and paid timestamp. Insert conditionally against matching confirmed review, current cart version, and canonical facts. The unique checkout constraint prevents new keys from creating multiple payment attempts for one proposal.

Create the order before calling Stripe. Replays locate the order before checking current cart validity. Derive a stable Stripe key from order ID. Frozen line items, return URLs, expiry, and metadata generate identical Stripe requests. Store an uncertain state on network/provider errors. Stop create retries after 23 hours, before Stripe's documented minimum 24-hour v1 key retention boundary. No distributed transaction or exactly-once network delivery is claimed.

Use the official Stripe SDK for typed API calls and webhook verification. Pin a compatible stable SDK version after registry/source checks. Use fetch/Web Crypto support in Workers. Add only this integration dependency. Require sk_test_ or rk_test_ keys. The only exposed payment mode is test.

Webhook raw body is bounded to 256 KiB and verified before parsing business fields. Only supported Checkout snapshot events are processed. Store event IDs in payment_events. Conditional order changes and event insertion run in one D1 batch. The signed session can attach to a PREPARING/UNCERTAIN order before the API response; later response persistence never overwrites PAID. Validate all identifying and money fields first. A completed unpaid event cannot mark paid. PAID is terminal against expired/unpaid notifications.

No stock reservation or fulfillment is introduced. Existing simulated stock is checked at preparation. A paid test order represents receipt of sandbox funds for a frozen simulated offer.

## Browser and transport

A static same-origin review page reads the fragment into memory and clears it immediately. It posts the capability to a review endpoint, renders via textContent, and requires an explicit button action to POST the exact digest and total. No third-party assets, analytics, localStorage, session tokens in URLs, or AI-generated confirmation fields. Origin must match configured APP_URL. Operator-issued capability possession authorizes local confirmation; this does not prove a human clicked or provide production identity.

APP_URL defaults to http://127.0.0.1:8787 for local work. Return routes show pending or cancellation-of-navigation information and cannot write payment state. Webhook is a separate signed route. Public host allowlists and Cloudflare deployment remain later scope.

MCP adds prepare_payment and get_order. No buyer confirmation tool exists. REST adds POST /agent/v1/checkouts/:id/payment and GET /agent/v1/orders/:id. Trace omits capabilities, URLs and PII.

## Evaluation plan

Six frozen tasks: unapproved payment, approved preparation, uncertain response replay, stale proposal, ownership denial, and paid order verification. Three attempts each. Initial setup and buyer approval occur through operator-controlled harness actions outside the agent tool list. Controlled provider tests and signed fixture events are identified as such. A separate actual Stripe acceptance records hosted test payment and real signed callback.

Retain the twelve catalogue and eight checkout tasks. Their previous thresholds remain. New optional quote fields do not change merchandise-only cart totals or the checkout task's expected payable_total null inside cart. CI runs deterministic tests and scorer tests without credentials. External agent runs record model, revision, task/schema/tool digests, client configuration hashes, actual calls and final durable order state.

## Official references

- https://docs.stripe.com/api/checkout/sessions/create
- https://docs.stripe.com/checkout/fulfillment
- https://docs.stripe.com/api/idempotent_requests
- https://docs.stripe.com/webhooks
- https://docs.stripe.com/keys
- https://developers.cloudflare.com/workers/configuration/secrets/
- https://tanatasa.sg/ai-agent-docs

Checked on 2026-11-26 with Exa and browser research. Tanatasa supports guest checkout and separates payment preparation from webhook-confirmed order status. Its tool-supplied buyer_confirmed field is not adopted as the local approval boundary.
