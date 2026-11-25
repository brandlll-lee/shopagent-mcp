import {
  hostHeaderValidationResponse,
  originValidationResponse,
} from "@modelcontextprotocol/server";
import { digest } from "../cart/session";
import type { PaymentConfig } from "../payment/contracts";
import { appUrl } from "../payment/stripe";

export type RemoteConfig = PaymentConfig & { REQUEST_LIMITER?: RateLimit };
const localHosts = ["localhost", "127.0.0.1", "[::1]"];

export function requestBoundary(request: Request, config: RemoteConfig) {
  const origin = config.APP_URL ? appUrl(config) : null;
  const remote = origin?.startsWith("https://") ?? false;
  if (!remote)
    return {
      remote,
      response:
        hostHeaderValidationResponse(request, localHosts) ??
        originValidationResponse(request, localHosts),
    };
  const target = new URL(origin as string);
  const host = request.headers.get("host");
  const source = request.headers.get("origin");
  return {
    remote,
    response:
      new URL(request.url).origin !== origin ||
      (host !== null && host.toLowerCase() !== target.host) ||
      (source !== null && source !== origin)
        ? new Response("Application host and origin required", { status: 403 })
        : undefined,
  };
}

export async function limitRequest(
  request: Request,
  session: string | null,
  config: RemoteConfig,
) {
  if (!config.REQUEST_LIMITER) throw new Error("Remote limiter unavailable");
  const key = session
    ? `session:${session}`
    : `ip:${await digest(request.headers.get("cf-connecting-ip") ?? "unknown")}`;
  const result = await config.REQUEST_LIMITER.limit({ key });
  return result.success
    ? null
    : Response.json(
        {
          ok: false,
          error: {
            code: "RATE_LIMITED",
            message: "The request limit was reached.",
            guidance:
              "Wait sixty seconds before retrying. Keep the same action key after uncertain writes.",
          },
        },
        {
          status: 429,
          headers: { "Retry-After": "60", "Cache-Control": "no-store" },
        },
      );
}
