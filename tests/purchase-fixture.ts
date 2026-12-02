import { env } from "cloudflare:workers";
import { createCheckout } from "../src/cart/checkout";
import { createCart } from "../src/cart/service";
import { provisionSession } from "../src/cart/session";
export const buyerDetails = {
  contact: {
    name: "Test Buyer",
    email: "buyer@example.test",
    phone: "+6500000000",
  },
  delivery: {
    address_line1: "10 Test Road",
    postal_code: "123456",
    unit_number: "#01-01",
  },
};
export async function purchaseFixture(quantity = 2) {
  const session = await provisionSession(env.DB);
  const cart = await createCart({
    db: env.DB,
    session: session.session_id,
    raw: { items: [{ variant_id: "v-0603084459384", quantity }] },
  });
  if (!cart.ok) throw new Error(cart.error.code);
  const key = crypto.randomUUID();
  const draft = await createCheckout({
    db: env.DB,
    session: session.session_id,
    raw: {
      cart_id: cart.cart.cart_id,
      version: 1,
      expected_total: quantity * 790,
      idempotency_key: key,
      details: buyerDetails,
    },
  });
  if (!draft.ok) throw new Error(draft.error.code);
  return { session, cart: cart.cart, checkout: draft.checkout, key };
}
