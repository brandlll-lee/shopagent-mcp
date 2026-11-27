# Trace a purchase

A trace groups one task. A span times one observed step. The lifecycle runner creates a trace ID for each trial. Its proxy creates a separate attempt span for each HTTP request and sends W3C `traceparent` to the Worker.

```text
Agent trial
  └─ OpenCode process turn
       └─ MCP HTTP attempt
            └─ Worker request
                 ├─ Session lookup in D1
                 └─ Tool business operation
                      ├─ D1 read or atomic batch
                      └─ Stripe API attempt, when required
```

The Worker returns `X-Trace-Id` and a distinct `X-Request-Id`. A missing or invalid incoming context starts a new server trace. Context never grants access. A normal client without propagation has separate server traces per request.

Spans contain start/end times, elapsed milliseconds, outcome, parent ID and safe attributes. Runtime spans time the actual OpenCode subprocess turn. D1 spans time actual database calls. A batch is one logical database span, not a claim about each internal SQL execution. Stripe spans time actual SDK calls. Provider-internal model timing and reasoning are unavailable. OpenCode events remain separate recorded client evidence.

A business rejection is an error even when MCP returns HTTP 200. Schema rejection and thrown exceptions also leave completed error spans. A response-loss test keeps the successful Worker span and an uncertain proxy span. These describe different observed events.

Checkout and payment records store their originating trace/span IDs. Later buyer-review and signed webhook requests start separate traces and link to that origin. Duplicate events remain observable. They do not create additional orders.

The attribute allowlist permits tool, route, method, HTTP status, resource IDs, versions, replay status, payment state, result count, dataset version and Stripe request/event IDs. Credentials, idempotency keys, delivery details, private links and full request/response bodies are excluded. A log sink failure does not change committed business results.

Lifecycle artifacts are under `.local/spec08/<batch>/<trial>/spans.json`. The trace checker rejects orphan or duplicate spans, unfinished timing, missing Worker attempts and missing D1 work. It runs separately from the durable-state grader. Hosted smoke exports a redacted example to Spec08 evidence. This is structured local/Worker logging, with no external telemetry collector.
