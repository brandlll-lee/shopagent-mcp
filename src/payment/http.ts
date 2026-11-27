import { execute } from "../catalog/execute";
import { readJsonBody } from "../http/json-body";
import { type Span, traceDatabase } from "../telemetry/trace";

import {
  type PaymentConfig,
  paymentFailure,
  reviewTokenSchema,
} from "./contracts";

import { confirmBuyerReview, readBuyerReview } from "./review";

import { getOrder, preparePayment } from "./service";

import { appUrl } from "./stripe";

function respond(result: { ok: boolean; error?: { code: string } }) {
  const code = result.error?.code ?? "";

  const status = result.ok
    ? 200
    : ["UNAUTHENTICATED", "unauthenticated"].includes(code)
      ? 401
      : ["RESOURCE_NOT_FOUND", "resource_not_found"].includes(code) ||
          code === "REVIEW_UNAVAILABLE"
        ? 404
        : code === "STORAGE_UNAVAILABLE" ||
            code === "PAYMENT_CONFIGURATION_REQUIRED" ||
            code === "PAYMENT_UNCERTAIN"
          ? 503
          : code === "STALE_CHECKOUT" ||
              [
                "IDEMPOTENCY_CONFLICT",
                "idempotency_conflict",
                "details_changed",
                "total_changed",
                "checkout_expired",
              ].includes(code) ||
              code === "QUOTE_MISMATCH"
            ? 409
            : code === "invalid_input" || code === "invalid_delivery_details"
              ? 422
              : 400;

  return Response.json(result, {
    status,

    headers: { "Cache-Control": "no-store" },
  });
}

const script = String.raw`

const token=location.hash.slice(1); history.replaceState(null,'',location.pathname);

const message=document.querySelector('#message'), detail=document.querySelector('#detail'), button=document.querySelector('button');

let quote;

async function post(suffix,body){const r=await fetch(location.pathname+suffix,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return r.json();}

async function load(){try{const r=await post('',{token});if(!r.ok)throw Error(r.error.message);quote=r.checkout;

const c=quote.cart,q=quote.payment_quote;detail.textContent=c.items.map(i=>i.name+' — '+i.quantity+' sales packages — SGD '+(i.line_total/100).toFixed(2)).join('\n')+'\n\nRecipient: '+quote.details.contact.name+'\nEmail: '+quote.details.contact.email+'\nAddress: '+[quote.details.delivery.address_line1,quote.details.delivery.address_line2,quote.details.delivery.unit_number,quote.details.delivery.city,quote.details.delivery.postal_code,quote.details.delivery.country].filter(Boolean).join(', ')+'\n\nSimulated shipping: SGD 0.00\nSimulated tax: SGD 0.00\nTotal: SGD '+(q.payable_total/100).toFixed(2)+'\nQuote: '+quote.snapshot_digest;

message.textContent=r.confirmed?'Approved. Return to your assistant to prepare test payment.':quote.validity==='CURRENT'?'Review these details before approval.':'This proposal is stale. Ask your assistant for a fresh proposal.';

button.disabled=r.confirmed||quote.validity!=='CURRENT';}catch(e){message.textContent=e.message;}}

button.addEventListener('click',async()=>{button.disabled=true;try{const r=await post('/confirm',{token,snapshot_digest:quote.snapshot_digest,expected_total:quote.payment_quote.payable_total});if(!r.ok)throw Error(r.error.message);message.textContent='Approved. Return to your assistant to prepare test payment. No payment has been made.';}catch(e){message.textContent=e.message;}});load();`;

export async function paymentHttp(
  request: Request,

  db: D1Database,

  requestId: string | Span,

  session: string | null,

  config: PaymentConfig,
): Promise<Response> {
  const url = new URL(request.url);

  const review = url.pathname.match(
    /^\/checkout\/review\/([^/]+)(\/confirm)?$/,
  );

  if (review) {
    if (request.method === "GET" && !review[2]) {
      const nonce = crypto.randomUUID();

      return new Response(
        `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Review test checkout</title><body><main><h1>Review test checkout</h1><p>Sandbox demo. Offers, shipping and tax are simulated. Stock is not reserved.</p><p id="message" role="status" aria-live="polite">Loading review…</p><pre id="detail"></pre><button disabled>Approve these details and total</button></main><script nonce="${nonce}">${script}</script></body></html>`,

        {
          headers: {
            "Content-Type": "text/html; charset=utf-8",

            "Cache-Control": "no-store",

            "Referrer-Policy": "no-referrer",

            "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`,

            "X-Content-Type-Options": "nosniff",
          },
        },
      );
    }

    if (request.method !== "POST")
      return new Response("Method not allowed", { status: 405 });

    const expected = config.APP_URL ? appUrl(config) : url.origin;

    if (request.headers.get("origin") !== expected)
      return new Response("Same-origin buyer action required", { status: 403 });

    const body = await readJsonBody(request);

    if ("response" in body) return body.response;

    const id = decodeURIComponent(review[1]);

    if (review[2])
      return respond(
        await execute(requestId, "confirm_buyer_review", (span) =>
          confirmBuyerReview(traceDatabase(db, span), id, body.input),
        ),
      );

    const parsed = reviewTokenSchema.safeParse(body.input);

    return respond(
      parsed.success
        ? await readBuyerReview(db, id, parsed.data.token)
        : paymentFailure(
            "INVALID_INPUT",

            "Review token is invalid.",

            "Open a valid buyer review link.",
          ),
    );
  }

  if (
    url.pathname === "/payment/return" ||
    url.pathname === "/payment/cancel"
  ) {
    if (request.method !== "GET")
      return new Response("Method not allowed", { status: 405 });

    return new Response(
      "Return to your assistant and use get_order to check payment status. This page does not confirm or cancel payment.",

      {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",

          "Cache-Control": "no-store",

          "Referrer-Policy": "no-referrer",
        },
      },
    );
  }

  if (!session)
    return respond(
      paymentFailure(
        "UNAUTHENTICATED",

        "A session credential is required.",

        "Connect with your session credential.",
      ),
    );

  if (url.search)
    return respond(
      paymentFailure(
        "INVALID_INPUT",

        "Query parameters are not supported.",

        "Use the documented path and JSON body.",
      ),
    );

  const order = url.pathname.match(/^\/agent\/v1\/orders\/([^/]+)$/);

  const pay = url.pathname.match(/^\/agent\/v1\/checkouts\/([^/]+)\/payment$/);

  if (!order && !pay) return new Response("Not found", { status: 404 });

  if (request.method !== (order ? "GET" : "POST"))
    return new Response("Method not allowed", { status: 405 });

  try {
    if (order)
      return respond(
        await execute(requestId, "get_order", (span) =>
          getOrder(traceDatabase(db, span), session, {
            order_id: decodeURIComponent(order[1]),
          }),
        ),
      );

    const body = await readJsonBody(request);

    if ("response" in body) return body.response;

    if (
      !body.input ||
      typeof body.input !== "object" ||
      Array.isArray(body.input) ||
      "checkout_id" in body.input
    )
      return respond(
        paymentFailure(
          "INVALID_INPUT",

          "Payment request body is invalid.",

          "Pass checkout_id only in the path.",
        ),
      );

    const input = {
      ...body.input,

      checkout_id: decodeURIComponent(pay?.[1] ?? ""),
    };

    return respond(
      await execute(requestId, "prepare_payment", (span) =>
        preparePayment(traceDatabase(db, span), session, input, config),
      ),
    );
  } catch {
    return respond(
      paymentFailure(
        "INVALID_INPUT",

        "The resource identifier is invalid.",

        "Use an identifier returned by the service.",
      ),
    );
  }
}
