# PayMongo integration principles

1. Browser requests a checkout session/order intent from a trusted backend endpoint.
2. Backend authenticates or validates guest checkout, loads authoritative cart/product/stock/pricing, calculates totals and creates a pending order with a unique internal reference.
3. Backend creates the PayMongo payment object using server-held credentials and supported API flow; never trusts client-supplied amount, paid status, or redirect query parameters.
4. Browser is redirected to provider-hosted payment UI where applicable.
5. Backend receives webhook, verifies signature using the exact raw request body and configured secret, validates event and resource identifiers, and deduplicates by provider event/payment ID.
6. State transition is atomic and constrained; duplicate or out-of-order events cannot double-fulfill, double-credit, or regress state.
7. Fulfillment occurs only after verified server-side payment state; reconciliation handles missed webhooks.
8. Store only necessary provider references and payment metadata; never store card PAN/CVV.

Exact API endpoints, supported payment methods, signature format, idempotency support, and PCI scope must be verified against current PayMongo documentation before implementation.
