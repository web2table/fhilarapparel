# FHILAR PayMongo Hosted Checkout
## Supabase Edge Function secrets
Configure in Project → Edge Functions → Secrets; never commit keys:
- `PAYMONGO_SECRET_KEY`: test secret key for sandbox, then live secret key after verified testing.
- `PAYMONGO_WEBHOOK_SECRET`: signing secret from the registered PayMongo webhook endpoint.
- `FHILAR_PUBLIC_URL`: full deployed storefront URL including any GitHub Pages repository path (or actual custom domain).
- `FHILAR_SHIPPING_FEE_PHP`: fixed shipping fee in PHP; defaults to 0 if unset.
- `PAYMONGO_PAYMENT_METHOD_TYPES`: optional comma-separated methods; defaults to `card,gcash,qrph`. Include only payment methods enabled for the merchant.
The authenticated `create-paymongo-checkout` function verifies the Supabase session and saved recipient address, then calls a service-role-only transactional RPC that recalculates prices from active variants, validates available inventory, and snapshots the shipping/contact details. It creates a PayMongo Hosted Checkout v2 session and redirects to the returned secure URL. Browser-supplied prices are never trusted.
COD orders are stored and inventory is deducted atomically at placement. Online inventory is deducted only after a signed, deduplicated webhook validates the payment amount and currency. The success redirect polls the customer's own order record; the browser redirect is not proof of payment.
## Webhook
Register `https://rbexomcdnzvtjcargkoa.supabase.co/functions/v1/paymongo-webhook` for `checkout_session.payment.paid` (also `payment.paid` only if a legacy payment flow remains). Match webhook mode to API key mode. JWT verification is disabled at the gateway for this provider endpoint; the handler verifies PayMongo's HMAC signature.
