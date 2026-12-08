import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:{...cors,"content-type":"application/json; charset=utf-8"}});
const b64=(v:string)=>btoa(v);
const supportedPaymongoMethods=new Set(["card","gcash","qrph","grab_pay","paymaya","shopee_pay","billease","dob","brankas"]);
function canonicalPaymongoMethod(value:unknown):string{
 if(typeof value!=="string")return "";
 const raw=value.trim().toLowerCase().replace(/[\s-]+/g,"_");
 const aliases:Record<string,string>={maya:"paymaya",grabpay:"grab_pay",shopeepay:"shopee_pay",qr_ph:"qrph"};
 if(aliases[raw])return aliases[raw];
 if(supportedPaymongoMethods.has(raw))return raw;
 const suffix=raw.match(/(?:^|_)(card|gcash|qrph|grab_pay|grabpay|paymaya|maya|shopee_pay|shopeepay|billease|dob|brankas)$/)?.[1]??"";
 return aliases[suffix]??(supportedPaymongoMethods.has(suffix)?suffix:"");
}
function extractPaymongoMethods(payload:any):string[]{
 const found=new Set<string>();
 const walk=(value:any,depth=0):void=>{
  if(depth>8||value==null)return;
  if(Array.isArray(value)){for(const item of value)walk(item,depth+1);return;}
  if(typeof value==="string"){const method=canonicalPaymongoMethod(value);if(method)found.add(method);return;}
  if(typeof value!=="object")return;
  const status=String(value.status??value.state??value.attributes?.status??"").toLowerCase();
  if(value.enabled===false||value.active===false||["inactive","disabled","declined","pending","under_review","processing"].includes(status))return;
  const candidates=[value.payment_method_type,value.identifier,value.code,value.name,value.attributes?.payment_method_type,value.attributes?.identifier,value.attributes?.code,value.attributes?.name,value.attributes?.type,value.type,value.id];
  for(const candidate of candidates){const method=canonicalPaymongoMethod(candidate);if(method)found.add(method);}
  for(const [key,child] of Object.entries(value)){
   // PayMongo capability responses can be keyed by method (e.g. { gcash: { enabled: true } })
   // rather than returning a list with payment_method_type. Preserve the key in that shape.
   const keyedMethod=canonicalPaymongoMethod(key);
   if(keyedMethod){
    const childStatus=String((child as any)?.status??(child as any)?.state??"").toLowerCase();
    const explicitlyUnavailable=child===false||(child&&typeof child==="object"&&(
      (child as any).enabled===false||(child as any).active===false||(child as any).available===false||
      ["inactive","disabled","declined","pending","under_review","processing"].includes(childStatus)
    ));
    if(!explicitlyUnavailable)found.add(keyedMethod);
   }
   if(["payment_methods","payment_method_types","data","attributes","capabilities","methods","active","enabled"].includes(key))walk(child,depth+1);
   else if(Array.isArray(child))walk(child,depth+1);
   else if(child&&typeof child==="object")walk(child,depth+1);
  }
 };
 walk(payload);
 return [...found].filter(method=>supportedPaymongoMethods.has(method));
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return json(405,{error:"Method not allowed"});
 const url=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),anonKey=Deno.env.get("SUPABASE_ANON_KEY"),paymongoKey=Deno.env.get("PAYMONGO_SECRET_KEY");
 if(!url||!serviceKey||!anonKey)return json(503,{error:"Order service is not configured"});
 const token=(req.headers.get("Authorization")??"").replace(/^Bearer\s+/i,"").trim();if(!token)return json(401,{error:"Sign in to place an order"});
 const userClient=createClient(url,anonKey,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:"Bearer "+token}}});
 const {data:{user},error:userError}=await userClient.auth.getUser(token);if(userError||!user||!user.email)return json(401,{error:"Your session is invalid. Please sign in again."});
 const db=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
 let body:any;try{body=await req.json();}catch{return json(400,{error:"Invalid JSON request"});}
 if(body?.action==="verify_checkout"){
  if(!paymongoKey)return json(503,{error:"PayMongo is not configured"});
  const orderNumber=String(body?.order_number??"").trim();
  if(!orderNumber)return json(400,{error:"Order reference is required"});
  const {data:ownedOrder,error:ownedError}=await userClient.from("orders").select("id,order_number,provider_reference,total_amount,currency,payment_status").eq("customer_id",user.id).eq("order_number",orderNumber).maybeSingle();
  if(ownedError||!ownedOrder)return json(404,{error:"Order not found for this account"});
  if(ownedOrder.payment_status==="paid")return json(200,{verified:true,payment_status:"paid"});
  const sessionId=String(ownedOrder.provider_reference??"");
  if(!sessionId.startsWith("cs_"))return json(409,{error:"No PayMongo checkout session is linked to this order"});
  let sessionResponse:Response;
  try{sessionResponse=await fetch("https://api.paymongo.com/v2/checkout_sessions/"+encodeURIComponent(sessionId),{headers:{Authorization:"Basic "+b64(paymongoKey+":"),Accept:"application/json"},signal:AbortSignal.timeout(12000)});}
  catch{return json(502,{error:"Could not verify the PayMongo checkout session yet"});}
  const sessionPayload:any=await sessionResponse.json().catch(()=>({}));
  if(!sessionResponse.ok){console.error("Checkout-session verification failed",sessionResponse.status,JSON.stringify(sessionPayload).slice(0,700));return json(502,{error:"PayMongo could not verify this checkout session"});}
  const session=sessionPayload?.data,attributes=session?.attributes;
  if(!attributes||String(session?.id)!==sessionId)return json(502,{error:"PayMongo returned an unexpected checkout session"});
  const payments=Array.isArray(attributes.payments)?attributes.payments:[];
  const paidPayment=payments.find((p:any)=>String(p?.status??p?.attributes?.status??"").toLowerCase()==="paid");
  if(!paidPayment)return json(200,{verified:false,payment_status:ownedOrder.payment_status,checkout_status:String(attributes.status??"pending")});
  const paidAttrs=paidPayment.attributes??paidPayment;
  const amountMinor=Number(attributes.amount_paid??paidAttrs.amount??paidAttrs.amount_paid??paidAttrs.amount_charged);
  const currency=String(paidAttrs.currency??attributes.currency??ownedOrder.currency??"").toUpperCase();
  if(!Number.isSafeInteger(amountMinor)||amountMinor!==Math.round(Number(ownedOrder.total_amount)*100)||currency!==String(ownedOrder.currency).toUpperCase()){
    console.error("PayMongo verified amount mismatch",orderNumber,{amountMinor,currency,expectedMinor:Math.round(Number(ownedOrder.total_amount)*100),expectedCurrency:ownedOrder.currency});
    return json(409,{error:"The verified payment amount does not match this order; manual reconciliation is required"});
  }
  const paymentId=String(paidAttrs.payment_id??paidAttrs.id??paidPayment.id??sessionId);
  const eventId="checkout-session-verification:"+sessionId+":"+paymentId;
  const {data:confirmed,error:confirmError}=await db.rpc("confirm_paymongo_order_paid",{p_order_id:ownedOrder.id,p_provider_reference:paymentId,p_event_id:eventId,p_amount_minor:amountMinor,p_currency:currency});
  if(confirmError){console.error("Checkout verification could not confirm order",orderNumber,confirmError.message);return json(500,{error:"Payment is verified by PayMongo but order confirmation failed; retry or reconcile"});
  }
  return json(200,{verified:true,payment_status:"paid",result:confirmed});
 }
 if(body?.action==="list_payment_methods"){
   if(!paymongoKey)return json(503,{error:"PayMongo is not configured"});
   // Test keys use simulated checkout channels. Merchant capability activation is a
   // live-account onboarding signal and must not restrict development checkout.
   if(paymongoKey.startsWith("sk_test_")){
    const testMethods=[...supportedPaymongoMethods];
    const configured=Deno.env.get("PAYMONGO_PAYMENT_METHOD_TYPES");
    const allowlist=configured?.trim()?new Set(configured.split(",").map(v=>canonicalPaymongoMethod(v)).filter(Boolean)):null;
    return json(200,{payment_methods:testMethods.filter(method=>!allowlist||allowlist.has(method))});
   }
  if(!paymongoKey)return json(503,{error:"PayMongo is not configured"});
  let capabilityResponse:Response;
  try{capabilityResponse=await fetch("https://api.paymongo.com/v1/merchants/capabilities/payment_methods",{headers:{Authorization:"Basic "+b64(paymongoKey+":"),Accept:"application/json"}});}
  catch{return json(502,{error:"Could not retrieve PayMongo payment methods"});}
  const capabilityPayload:any=await capabilityResponse.json().catch(()=>({}));
  if(!capabilityResponse.ok){console.error("PayMongo capability lookup failed",capabilityResponse.status,JSON.stringify(capabilityPayload).slice(0,800));return json(502,{error:"PayMongo payment methods are temporarily unavailable"});}
  const active=extractPaymongoMethods(capabilityPayload);
  console.info("PayMongo capability diagnostic",JSON.stringify({httpStatus:capabilityResponse.status,keyMode:paymongoKey.startsWith("sk_test_")?"test":paymongoKey.startsWith("sk_live_")?"live":"unknown",payloadShape:Array.isArray(capabilityPayload?.data)?"data-array":typeof capabilityPayload?.data,dataKeys:capabilityPayload?.data&&typeof capabilityPayload.data==="object"&&!Array.isArray(capabilityPayload.data)?Object.keys(capabilityPayload.data):[],recognizedMethods:active,capabilityPayload:JSON.stringify(capabilityPayload).slice(0,1800)}));
  const configured=Deno.env.get("PAYMONGO_PAYMENT_METHOD_TYPES");
  const allowlist=configured?.trim()?new Set(configured.split(",").map(v=>canonicalPaymongoMethod(v)).filter(Boolean)):null;
  const methods=[...new Set(active)].filter(method=>!allowlist||allowlist.has(method));
  if(!methods.length)console.warn("PayMongo capabilities returned no recognized active checkout methods",{httpStatus:capabilityResponse.status,topLevelKeys:Object.keys(capabilityPayload??{}),dataType:Array.isArray(capabilityPayload?.data)?"array":typeof capabilityPayload?.data,dataKeys:capabilityPayload?.data&&typeof capabilityPayload.data==="object"?Object.keys(capabilityPayload.data):[]});
  return json(200,{payment_methods:methods});
 }
 const method=body?.payment_method;if(!["online","cod"].includes(method))return json(400,{error:"Choose a valid payment method"});
 const selectedPaymongoMethod=canonicalPaymongoMethod(typeof body?.payment_method_type==="string"?body.payment_method_type:"");
 const allowedMethods=supportedPaymongoMethods;
 const configuredMethods=Deno.env.get("PAYMONGO_PAYMENT_METHOD_TYPES");
 const methods=(configuredMethods?.trim()?configuredMethods.split(","):Array.from(allowedMethods)).map(canonicalPaymongoMethod).filter(x=>allowedMethods.has(x));
 if(method==="online"&&!selectedPaymongoMethod)return json(400,{error:"Select an active PayMongo payment method"});
 if(method==="online"&&selectedPaymongoMethod&&!allowedMethods.has(selectedPaymongoMethod))return json(400,{error:"Unsupported PayMongo payment method"});
 if(method==="online"&&selectedPaymongoMethod&&configuredMethods?.trim()&&!methods.includes(selectedPaymongoMethod))return json(400,{error:"That payment method is not enabled for this checkout"});
 let checkoutBase="";
 if(method==="online"){
  if(!paymongoKey)return json(503,{error:"PayMongo is not configured. Add PAYMONGO_SECRET_KEY in Supabase Edge Function secrets."});
  if(paymongoKey.startsWith("sk_test_")){
   if(!supportedPaymongoMethods.has(selectedPaymongoMethod))return json(400,{error:"Unsupported PayMongo test payment method"});
   const configured=Deno.env.get("PAYMONGO_PAYMENT_METHOD_TYPES");
   if(configured?.trim()&&!configured.split(",").map(canonicalPaymongoMethod).includes(selectedPaymongoMethod))return json(409,{error:"That payment method is not enabled for this checkout"});
  }else{
  let activeResponse:Response;
  try{activeResponse=await fetch("https://api.paymongo.com/v1/merchants/capabilities/payment_methods",{headers:{Authorization:"Basic "+b64(paymongoKey+":"),Accept:"application/json"},signal:AbortSignal.timeout(10000)});}
  catch{return json(502,{error:"Could not verify active PayMongo methods. Please retry."});}
  const activePayload:any=await activeResponse.json().catch(()=>({}));
  if(!activeResponse.ok){console.error("PayMongo active-method verification failed",activeResponse.status,Object.keys(activePayload??{}));return json(502,{error:"PayMongo could not verify this payment method. Please retry."});}
  const liveMethods=extractPaymongoMethods(activePayload).filter(m=>!configuredMethods?.trim()||methods.includes(m));
  if(!liveMethods.length)return json(409,{error:"No active payment methods are available on the configured PayMongo key. Check test/live mode and activation in PayMongo."});
  if(!liveMethods.includes(selectedPaymongoMethod))return json(409,{error:"This payment method is no longer active on PayMongo. Refresh checkout and choose another method."});
  }
  const configuredBase=Deno.env.get("FHILAR_PUBLIC_URL");let baseUrl:URL;
  if(!configuredBase)return json(503,{error:"Set FHILAR_PUBLIC_URL to the deployed storefront URL in Supabase Edge Function secrets"});
  try{baseUrl=new URL(configuredBase);}catch{return json(503,{error:"FHILAR_PUBLIC_URL is invalid"});}
  if(baseUrl.protocol!=="https:"||baseUrl.hostname==="localhost")return json(503,{error:"FHILAR_PUBLIC_URL must be a public HTTPS storefront URL"});
  checkoutBase=(baseUrl.origin+baseUrl.pathname).replace(/\/$/,"");
 }
 if(!Array.isArray(body?.items)||body.items.length<1||body.items.length>50)return json(400,{error:"Your selected cart is empty or invalid"});
 const items=body.items.map((i:any)=>({variant_id:String(i?.variant_id??""),quantity:Number(i?.quantity)}));
 if(items.some((i:any)=>!i.variant_id||!Number.isInteger(i.quantity)||i.quantity<1||i.quantity>20))return json(400,{error:"One or more cart quantities are invalid"});
 const {data:address,error:addressError}=await db.from("customer_addresses").select("recipient_name,contact_number,address_label,is_default,address_line,barangay,city,province,postal_code").eq("user_id",user.id).order("is_default",{ascending:false}).limit(1).maybeSingle();
 if(addressError){console.error("Saved shipping address lookup failed",addressError.code,addressError.message);return json(500,{error:"Could not load your saved shipping address"});}
 if(!address||!address.recipient_name||!/^09\d{9}$/.test(address.contact_number??"")||!address.address_line||!address.city||!address.province)return json(400,{error:"Please complete your saved shipping address and contact number first"});
 const shipping=Number(Deno.env.get("FHILAR_SHIPPING_FEE_PHP")??"0");if(!Number.isFinite(shipping)||shipping<0||shipping>100000)return json(503,{error:"Shipping fee configuration is invalid"});
 const orderNumber="FH-"+Date.now().toString(36).toUpperCase()+"-"+crypto.randomUUID().slice(0,8).toUpperCase();
 const ship={recipient_name:address.recipient_name,contact_number:address.contact_number,address_label:address.address_label,is_default:address.is_default,address_line:address.address_line,barangay:address.barangay,city:address.city,province:address.province,postal_code:address.postal_code};
 const {data:order,error:orderError}=await db.rpc("create_storefront_order",{p_order_number:orderNumber,p_customer_id:user.id,p_customer_email:user.email,p_shipping_address:ship,p_shipping_amount:shipping,p_payment_method:method,p_items:items,p_order_notes:typeof body.notes==="string"?body.notes.slice(0,2000):null});
 if(orderError){console.error("Order RPC failed",orderError.message);const msg=orderError.message||"";return json(400,{error:msg.includes("Insufficient stock")?msg:msg.includes("unavailable")?msg:"Could not place this order. Review your cart and retry."});}
 if(method==="cod")return json(200,{order_number:order.order_number,order_id:order.order_id,payment_method:"cod",total_amount:order.total_amount});
 const base=checkoutBase;
 const success=base+"/#/checkout?payment=success&order="+encodeURIComponent(order.order_number),cancel=base+"/#/checkout?payment=cancelled&order="+encodeURIComponent(order.order_number);
 const lines=(order.items as any[]).map(i=>({name:String(i.name).slice(0,120),amount:Math.round(Number(i.unit_price)*100),currency:"PHP",quantity:Number(i.quantity)}));if(shipping>0)lines.push({name:"Shipping",amount:Math.round(shipping*100),currency:"PHP",quantity:1});
 const payload={data:{attributes:{line_items:lines,payment_method_types:selectedPaymongoMethod?[selectedPaymongoMethod]:methods,success_url:success,cancel_url:cancel,reference_number:order.order_number,description:"FHILAR order "+order.order_number,send_email_receipt:true,metadata:{order_id:String(order.order_id),order_number:String(order.order_number),...(selectedPaymongoMethod?{payment_method_type:selectedPaymongoMethod}:{})}}}};
 let response:Response;
 try{response=await fetch("https://api.paymongo.com/v2/checkout_sessions",{method:"POST",headers:{Authorization:"Basic "+b64(paymongoKey+":"),"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(payload)});}
 catch{await db.from("orders").update({payment_status:"failed"}).eq("id",order.order_id);return json(502,{error:"Could not connect to PayMongo. Retry or choose COD."});}
 const result:any=await response.json().catch(()=>({})),session=result?.data,checkoutUrl=session?.attributes?.checkout_url;
 if(!response.ok||typeof checkoutUrl!=="string"||!checkoutUrl.startsWith("https://checkout.paymongo.com/")){console.error("PayMongo session creation failed",response.status,JSON.stringify(result).slice(0,1200));await db.from("orders").update({payment_status:"failed"}).eq("id",order.order_id);return json(502,{error:"PayMongo could not create a checkout session. Retry or choose COD."});}
 const {error:updateError}=await db.from("orders").update({provider_reference:session.id}).eq("id",order.order_id);if(updateError){console.error("Could not persist PayMongo session reference",updateError.message);return json(500,{error:"Payment session created but order reference could not be saved. Contact support.",order_number:order.order_number});}
 return json(200,{order_number:order.order_number,order_id:order.order_id,checkout_url:checkoutUrl,payment_method:"online",total_amount:order.total_amount});
});