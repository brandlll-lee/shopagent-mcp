# Resolve an error

Read the returned error code and guidance before retrying. A timeout means completion is unknown.

## Access rejected

`401` means the invitation is missing, expired, or revoked. Ask the operator for a current invitation. Configure its bearer token through the client environment. Do not put it in a prompt or URL.

`403` can mean the request origin is not allowed. Use the documented service origin. Keep the current host and origin checks enabled.

## Cart or checkout changed

On `cart_changed`, read the cart again. On `details_changed`, read the checkout again. Decide from current contents before writing. Do not just increment the submitted version.

On `idempotency_conflict`, the action key was already used with different arguments. To recover an uncertain request, use its original key and payload. A distinct intended purchase needs a distinct cart.

On `cart_locked`, read the linked checkout. Creating a second checkout with another key does not bypass the lock.

## Payment is pending

`BUYER_APPROVAL_REQUIRED` needs independent buyer review. An Agent cannot approve through a tool. A payment link means pending payment. Only `get_order` with `PAID` confirms a verified Stripe Sandbox event.

On `PAYMENT_UNCERTAIN`, follow the returned recovery guidance. Do not assume the provider failed or create another purchase. See [payment recovery](./tools.md#payment-and-approval).

## Search returns no products

Check the filter meanings in the [tool reference](./tools.md#search_products). Unknown ingredients do not prove an ingredient is absent. Unit-price sorting excludes unknown or incompatible quantities.

## Model service fails

A model-provider `401`, `402`, or timeout is an infrastructure failure. Record the run as invalid. Restore access before repeating it. Do not count a missing Agent response as a task success.
