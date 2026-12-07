# PayMongo paid-order webhook

## Deployed endpoint

`https://rbexomcdnzvtjcargkoa.supabase.co/functions/v1/paymongo-webhook`

Edge Function slug: `paymongo-webhook` (JWT verification disabled because PayMongo cannot send a Supabase user JWT; the handler verifies the PayMongo HMAC signature instead).

## Required secret

In Supabase Dashboard → FHILAR project → Edge Functions → Secrets, set:

- `PAYMONGO_WEBHOOK_SECRET`: the endpoint signing secret shown in PayMongo Developers → Webhooks. This is not a PayMongo API secret key.

The function also uses Supabase's built-in `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` environment values.

## PayMongo endpoint configuration

Register the deployed URL in PayMongo Developers → Webhooks and subscribe to:

- `payment.paid`
- `checkout_session.payment.paid`

Keep separate webhook endpoints/secrets for test and live mode as PayMongo scopes them by mode.

## Order correlation contract

When creating the PayMongo payment or Checkout Session, attach either:

- `metadata.order_id` (FHILAR UUID), or
- `metadata.order_number`, or
- `reference_number` equal to FHILAR `orders.order_number`.

The handler also attempts a match against `orders.provider_reference`. Do not trust client-provided amount or paid status; the signed PayMongo event and authoritative persisted order total are checked.

## Inventory transaction

The verified webhook calls the service-role-only SQL function `confirm_paymongo_order_paid`. In one database transaction it locks the order, checks the event idempotency key, currency and exact amount (PHP minor units), verifies all line items have variant IDs, decrements each variant only if sufficient stock remains, marks the order paid/confirmed, and records the webhook event. Any stock failure rolls the transaction back; the webhook returns a retryable 500 and requires inventory replenishment or manual reconciliation. A repeated or already-paid event never deducts stock a second time.

Inventory is not reserved or decremented at add-to-cart, checkout initiation, or pending payment.

## Current integration status

The storefront now calls the authenticated Supabase Edge Function `create-paymongo-checkout`, which validates the signed-in customer and saved address, recalculates prices from active variants, creates the order and order-item snapshots through a service-role-only transactional RPC, and requests a PayMongo Hosted Checkout v2 session. Online orders are marked paid and stock deducted only after the signed webhook confirms the exact PHP amount and currency. The webhook accepts the classic event envelope and current Hosted Checkout v2 shape.

Configure these Supabase Edge Function secrets before running a live checkout: `PAYMONGO_SECRET_KEY` (use a test key first), `PAYMONGO_WEBHOOK_SECRET`, and `FHILAR_PUBLIC_URL` (the full deployed URL including any GitHub Pages repository path). Optionally configure `FHILAR_SHIPPING_FEE_PHP` and `PAYMONGO_PAYMENT_METHOD_TYPES`. Never commit secrets or put them in Vite environment variables. Test in PayMongo test mode and verify the webhook confirms the order before switching to live keys.
