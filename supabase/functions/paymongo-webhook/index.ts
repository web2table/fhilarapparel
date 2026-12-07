import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8" } });

function parseSignature(header: string) {
  const parts: Record<string, string> = {};
  for (const item of header.split(",")) {
    const [key, ...value] = item.trim().split("=");
    if (key && value.length) parts[key] = value.join("=");
  }
  return parts;
}
function constantTimeEqual(a: string, b: string) {
  const aa = new TextEncoder().encode(a), bb = new TextEncoder().encode(b);
  let diff = aa.length ^ bb.length;
  for (let i = 0; i < Math.max(aa.length, bb.length); i++) diff |= (aa[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}
async function hmacHex(secret: string, input: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(input));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
}
async function verifySignature(rawBody: string, header: string, secret: string, liveMode: boolean) {
  const parts = parseSignature(header), timestamp = Number(parts.t);
  if (!Number.isFinite(timestamp) || timestamp <= 0) return false; // Allow delayed provider retries; event/order idempotency prevents replayed deductions.
  const provided = liveMode ? parts.li : parts.te;
  return Boolean(provided) && constantTimeEqual(await hmacHex(secret, parts.t + "." + rawBody), provided.toLowerCase());
}
const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });
  const secret = Deno.env.get("PAYMONGO_WEBHOOK_SECRET"), url = Deno.env.get("SUPABASE_URL"), serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret || !url || !serviceKey) return json(503, { error: "Webhook endpoint is not configured" });

  const raw = await req.text();
  let payload: any;
  try { payload = JSON.parse(raw); } catch { return json(400, { error: "Invalid JSON" }); }
  // Accept classic webhook envelopes and current Hosted Checkout v2.
  const outer = payload?.data; let eventId = typeof payload?.id === "string" ? payload.id : "";
  let eventType: string | undefined, live = false, resource: any, attrs: any;
  if (outer?.attributes?.data) { const ea=outer.attributes; resource=ea.data; attrs=resource?.attributes; eventId=eventId||(typeof outer.id==="string"?outer.id:""); eventType=ea.type; live=ea.livemode===true; }
  else if (outer?.data?.id && typeof outer?.type==="string") { resource=outer.data; attrs=resource?.attributes; eventType=outer.type; live=outer.livemode===true; eventId=eventId||(typeof outer.id==="string"?outer.id:`${eventType}:${resource.id}:${outer.created_at??""}`); }
  else if (outer?.id && outer?.attributes?.data) { const ea=outer.attributes; resource=ea.data; attrs=resource?.attributes; eventId=eventId||String(outer.id); eventType=ea.type; live=ea.livemode===true; }
  if (!eventId || typeof eventType!=="string" || !resource?.id || !attrs || typeof attrs!=="object") return json(400,{error:"Malformed event envelope"});
  const signature = req.headers.get("Paymongo-Signature") ?? "";
  if (!(await verifySignature(raw, signature, secret, live))) return json(401, { error: "Invalid PayMongo signature" });
  if (eventType !== "payment.paid" && eventType !== "checkout_session.payment.paid") return json(200, { received: true, ignored: true, event_id: eventId });

  let paymentReference = String(resource.id), paidAmount = Number.NaN, currency = String(attrs.currency ?? "PHP").toUpperCase();
  if (eventType === "payment.paid") {
    if (String(attrs.status).toLowerCase() !== "paid") return json(400, { error: "Payment resource is not paid" });
    paidAmount = Number(attrs.amount);
  } else {
    const payments = Array.isArray(attrs.payments) ? attrs.payments : [];
    const paid = payments.find((p: any) => String(p?.status ?? p?.attributes?.status ?? "").toLowerCase() === "paid");
    if (!paid) return json(400, { error: "Checkout session contains no paid payment" });
    const pa=paid.attributes??paid;
    paymentReference=String(pa.payment_id??pa.id??attrs.payment_intent?.id??attrs.payment_intent_id??paid.id??resource.id);
    paidAmount=Number(attrs.amount_paid??pa.amount_charged??pa.amount_paid??pa.amount??attrs.amount_total??attrs.amount);
    currency=String(pa.currency??attrs.currency??"PHP").toUpperCase();
  }
  if (!Number.isSafeInteger(paidAmount) || paidAmount < 0 || currency !== "PHP") return json(400, { error: "Unsupported or invalid amount/currency" });

  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const metadata = attrs.metadata && typeof attrs.metadata === "object" ? attrs.metadata : {};
  const refs = [metadata.order_id, metadata.order_number, attrs.reference_number, attrs.external_reference_number,
    attrs.payment_intent_id, resource.id, paymentReference].filter((v): v is string => typeof v === "string" && v.trim().length > 0);
  let orderId: string | null = null;
  for (const ref of refs) {
    if (isUuid(ref)) {
      const { data, error } = await db.from("orders").select("id").eq("id", ref).maybeSingle();
      if (error) return json(500, { error: "Order lookup failed" });
      if (data?.id) { orderId = data.id; break; }
    }
    const { data: byNumber, error: e1 } = await db.from("orders").select("id").eq("order_number", ref).maybeSingle();
    if (e1) return json(500, { error: "Order lookup failed" });
    if (byNumber?.id) { orderId = byNumber.id; break; }
    const { data: byRef, error: e2 } = await db.from("orders").select("id").eq("provider_reference", ref).maybeSingle();
    if (e2) return json(500, { error: "Provider reference lookup failed" });
    if (byRef?.id) { orderId = byRef.id; break; }
  }
  if (!orderId) {
    console.error("Signed paid event has no matching order", eventId, eventType);
    return json(422, { error: "Paid event cannot be correlated to an order; manual reconciliation required", event_id: eventId });
  }
  const { data, error } = await db.rpc("confirm_paymongo_order_paid", {
    p_order_id: orderId, p_provider_reference: paymentReference, p_event_id: eventId, p_amount_minor: paidAmount, p_currency: currency,
  });
  if (error) {
    console.error("Payment confirmation/stock transaction failed", eventId, error.message);
    return json(500, { error: "Payment confirmation failed; retry/reconciliation required", event_id: eventId });
  }
  return json(200, { received: true, event_id: eventId, order_id: orderId, result: data });
});
