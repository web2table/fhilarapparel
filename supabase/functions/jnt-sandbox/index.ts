// FHILAR J&T sandbox adapter. Credentials remain in Supabase function secrets.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import CryptoJS from "npm:crypto-js@4.2.0";
const DEMO_BASE = "https://demoopenapi.jtexpress.ph/webopenplatformapi";
const cors = { "Access-Control-Allow-Origin": Deno.env.get("FHILAR_ALLOWED_ORIGIN") ?? "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" };
const json = (status: number, payload: unknown) => new Response(JSON.stringify(payload), { status, headers: cors });
const makeDigest = (body: string, key: string) => CryptoJS.enc.Base64.stringify(CryptoJS.MD5(body + key));
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "POST required" });
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\\s+/i, "");
  if (!token) return json(401, { error: "Authentication required" });
  const url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anon) return json(500, { error: "Supabase function configuration missing" });
  const sb = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return json(401, { error: "Invalid session" });
  if (!["management", "fulfillment"].includes(data.user.app_metadata?.role)) return json(403, { error: "Management or fulfillment role required" });
  const apiAccount = Deno.env.get("JT_API_ACCOUNT"), apiKey = Deno.env.get("JT_API_KEY");
  if (!apiAccount || !apiKey) return json(503, { error: "J&T sandbox credentials are not configured" });
  let input: { operation?: string; payload?: unknown };
  try { input = await req.json(); } catch { return json(400, { error: "Invalid JSON body" }); }
  const paths: Record<string, string> = { createOrder: "/api/order/addOrder", cancelOrder: "/api/order/cancelOrder", inquiry: "/api/order/getOrders", printWaybill: "/api/order/printOrder", tracking: "/api/logistics/trace" };
  const path = input.operation ? paths[input.operation] : undefined;
  if (!path) return json(400, { error: "Unsupported operation" });
  if (!input.payload || typeof input.payload !== "object" || Array.isArray(input.payload)) return json(400, { error: "payload must be a JSON object" });
  let base = Deno.env.get("JT_API_BASE_URL") || DEMO_BASE;
  if (base.endsWith("/")) base = base.slice(0, -1);
  if (base !== DEMO_BASE) return json(403, { error: "Adapter is locked to J&T sandbox endpoint" });
  const body = JSON.stringify(input.payload);
  try {
    const upstream = await fetch(base + path, { method: "POST", headers: { "Content-Type": "application/json", apiAccount, digest: makeDigest(body, apiKey) }, body, signal: AbortSignal.timeout(25000) });
    const raw = await upstream.text(); let response: unknown;
    try { response = JSON.parse(raw); } catch { response = { raw: raw.slice(0, 2000) }; }
    if (!upstream.ok) return json(502, { error: "J&T sandbox HTTP error", status: upstream.status, response });
    return json(200, { sandbox: true, operation: input.operation, response });
  } catch (e) { return json(502, { error: "Unable to reach J&T sandbox", detail: e instanceof Error ? e.message : "Unknown error" }); }
});