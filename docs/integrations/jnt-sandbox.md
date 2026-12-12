# FHILAR J&T Express sandbox adapter

This is a **sandbox-only server-side proxy** for J&T Express Philippines Open API.
It is not enabled in the storefront UI yet and does not create shipments automatically.

## Why server-side

The J&T account/key are secrets. Do not add them to `apps/storefront/.env`,
`VITE_*`, browser code, or Git. The function checks the caller's Supabase
session and requires trusted `app_metadata.role` to be `management` or
`fulfillment`.

## Required Supabase function secrets

Set these in Supabase Edge Function secrets:

- `JT_API_ACCOUNT` — issued by J&T
- `JT_API_KEY` — private signing key issued by J&T
- `JT_API_BASE_URL` — optional; must equal
  `https://demoopenapi.jtexpress.ph/webopenplatformapi`
- `FHILAR_ALLOWED_ORIGIN` — optional browser origin restriction (for example
  `https://web2table.github.io`)

The adapter refuses any non-demo base URL. It uses the community-documented
sandbox signing pattern: Base64(MD5(JSON.stringify(payload) + API key)) and
sends `apiAccount` and `digest` headers. Confirm signing and payload contract
with J&T PH-issued docs/credentials before treating this as authoritative.

## Deploy

From a Supabase CLI environment linked to FHILAR's project:

```sh
supabase secrets set JT_API_ACCOUNT=... JT_API_KEY=... FHILAR_ALLOWED_ORIGIN=https://web2table.github.io
supabase functions deploy jnt-sandbox
```

Do not commit secret values. Supabase's gateway JWT verification remains enabled.

## Invoke

POST to `/functions/v1/jnt-sandbox` with the signed-in user's access token:

```json
{
  "operation": "createOrder",
  "payload": {
    "customerTxId": "FH-SANDBOX-ORDER-001",
    "serviceType": "EZ",
    "orderType": 1,
    "expressType": 1,
    "deliveryType": 1,
    "goodsType": 2,
    "weight": "1",
    "totalQuantity": "1",
    "itemsValue": "100",
    "remark": "Apparel",
    "sender": { "name": "Sandbox Sender", "mobile": "09170000000", "address": "Test address", "city": "Test city", "area": "Test province", "postCode": "1000" },
    "receiver": { "name": "Sandbox Receiver", "mobile": "09171111111", "address": "Test address", "city": "Test city", "area": "Test province", "postCode": "1000" }
  }
}
```

Supported operation names and path mappings:

- `createOrder` → `/api/order/addOrder`
- `cancelOrder` → `/api/order/cancelOrder`
- `inquiry` → `/api/order/getOrders`
- `printWaybill` → `/api/order/printOrder`
- `tracking` → `/api/logistics/trace`

Payload schemas above are based on publicly available third-party sample code,
not an official J&T PH specification. Use fake data in sandbox only. Before
production: validate schema/signature with J&T, add server-side order ownership
and idempotency checks, persist the waybill/tracking response in FHILAR's
fulfillment records, and review cancellation/label access controls.
