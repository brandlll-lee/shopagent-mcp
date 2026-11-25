import Stripe from "stripe";
import type { PaymentConfig } from "./contracts";

export function stripeClient(config: PaymentConfig): Stripe | null {
  if (!/^(?:sk|rk)_test_/.test(config.STRIPE_SECRET_KEY ?? "")) return null;
  return new Stripe(config.STRIPE_SECRET_KEY as string, {
    httpClient: Stripe.createFetchHttpClient(),
    maxNetworkRetries: 0,
    timeout: 15_000,
  });
}

export function appUrl(config: PaymentConfig): string {
  const url = new URL(config.APP_URL ?? "http://127.0.0.1:8787");
  if (
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    )
  )
    throw new Error("Invalid application origin");
  return url.origin;
}
