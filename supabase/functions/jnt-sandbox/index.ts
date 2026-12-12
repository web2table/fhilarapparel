// FHILAR server-side J&T Express adapter — sandbox only.
// Never expose J&T credentials to the browser or Vite env.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import CryptoJS from "npm:crypto-js@4.2.0";

const DEMO_BASE = "https://demoopenapi.jtexpress.ph/webopenplatformapi";
const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("FHILAR_ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const json = (status: number, payload: unknown) =>
  new Response(JSON.stringify(payload), { status, headers: cors });

function digest(body: string, key: string) {
  return CryptoJS.enc.Base64.stringify(CryptoJS.MD5(body + key));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "POST required" });

  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token) return json(401, { error: "Authentication required" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) return json(500, { error: "Supabase function configuration missing" });

  const sb = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await sb.auth.getUser(token);
  if (userError || !userData.user) return json(401, { error: "Invalid session" });
  const role = userData.user.app_metadata?.role;
  if (!["management", "fulfillment"].includes(role)) return json(403, { error: "Management or fulfillment role required" });

  const apiAccount = Deno.env.get("JT_API_ACCOUNT");
  const apiKey = Deno.env.get("JT_API_KEY");
  if (!apiAccount || !apiKey) return json(503, { error: "J&T sandbox credentials are not configured" });

  let input: Record<string, unknown>;
  try { input = await req.json(); } catch { return json(400, { error: "Invalid JSON body" }); }
  const operation = input.operation;
  const allowed: Record<string, { path: string; required: string[] }> = {
    createOrder: { path: "/api/order/addOrder", required: ["payload"] },
    cancelOrder: { path: "/api/order/cancelOrder", required: ["payload"] },
    inquiry: { path: "/api/order/getOrders", required: ["payload"] },
    printWaybill: { path: "/api/order/printOrder", required: ["payload"] },
    tracking: { path: "/api/logistics/trace", required: ["payload"] },
  };
  const spec = typeof operation === "string" ? allowed[operation] : undefined;
  if (!spec) return json(400, { error: "Unsupported operation" });
  if (!input.payload || typeof input.payload !== "object" || Array.isArray(input.payload)) {
    return json(400, { error: "payload must be a JSON object" });
  }

  // Allow only the official demo host. Production activation is deliberately not enabled here.
  const baseUrl = (Deno.env.get("JT_API_BASE_URL") || DEMO_BASE).replace(/\/$/, "");
  if (baseUrl !== DEMO_BASE) return json(403, { error: "This adapter is locked to J&T sandbox endpoint" });

  const body = JSON.stringify(input.payload);
  try {
    const upstream = await fetch(baseUrl + spec.path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apiAccount,
        digest: digest(body, apiKey),
      },
      body,
      signal: AbortSignal.timeout(25000),
    });
    const text = await upstream.text();
    let data: unknown;
    try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 2000) }; }
    if (!upstream.ok) return json(502, { error: "J&T sandbox returned HTTP error", status: upstream.status, response: data });
    return json(200, { sandbox: true, operation, response: data });
  } catch (e) {
    return json(502, { error: "Unable to reach J&T sandbox", detail: e instanceof Error ? e.message : "Unknown network error" });
  }
});
