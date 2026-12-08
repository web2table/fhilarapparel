import { useEffect, useState } from 'react';
import styles from './OrderConfirmation.module.css';
import { supabase } from './lib/supabase';
import logo from '../../../fhilar1.png';
type OrderRow={id:string;order_number:string;status:string;payment_status:string;payment_provider:string|null;currency:string;subtotal:number|string;shipping_amount:number|string;total_amount:number|string;created_at:string;shipping_address:Record<string,unknown>};
type ItemRow={id:string;product_name_snapshot:string;variant_name_snapshot:string|null;quantity:number;unit_price:number|string;line_total:number|string};
const money=(value:number|string,currency='PHP')=>new Intl.NumberFormat('en-PH',{style:'currency',currency}).format(Number(value)||0);
const title=(value:string)=>value.replace(/[_-]/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
export function OrderConfirmation(){
 const orderNumber=new URLSearchParams(window.location.hash.split('?')[1]??'').get('order')??'';
 const paymentSuccess=new URLSearchParams(window.location.hash.split('?')[1]??'').get('payment')==='success';
 const [order,setOrder]=useState<OrderRow|null>(null),[items,setItems]=useState<ItemRow[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let active=true;const load=async()=>{setLoading(true);setError('');if(!supabase){if(active){setError('Order details are temporarily unavailable.');setLoading(false);}return;}
  const {data:{user},error:userError}=await supabase.auth.getUser();if(userError||!user){if(active){setError('Please sign in to securely view this order.');setLoading(false);}return;}
  if(!orderNumber){if(active){setError('The order reference is missing from this confirmation link.');setLoading(false);}return;}
  // The hosted-checkout return is not itself proof of payment. Ask our server to
  // retrieve and validate the PayMongo session before rendering current order state.
  if(paymentSuccess){try{await supabase.functions.invoke('create-paymongo-checkout',{body:{action:'verify_checkout',order_number:orderNumber}});}catch{/* Webhook or manual refresh can reconcile if provider verification is temporarily unavailable. */}}
  if(!active)return;
  const {data:found,error:orderError}=await supabase.from('orders').select('id,order_number,status,payment_status,payment_provider,currency,subtotal,shipping_amount,total_amount,created_at,shipping_address').eq('customer_id',user.id).eq('order_number',orderNumber).maybeSingle();
  if(!active)return;if(orderError||!found){setError('We could not retrieve this order for your account. Please check Order History.');setLoading(false);return;}
  const {data:lines,error:linesError}=await supabase.from('order_items').select('id,product_name_snapshot,variant_name_snapshot,quantity,unit_price,line_total').eq('order_id',found.id);
  if(!active)return;if(linesError){setError('Your order is placed, but its item summary could not be loaded.');setOrder(found as OrderRow);setLoading(false);return;}
  setOrder(found as OrderRow);setItems((lines??[]) as ItemRow[]);setLoading(false);
 };void load();return()=>{active=false;};},[orderNumber,refresh]);
 const address=order?.shipping_address??{};const addressText=[address.address_line,address.barangay,address.city,address.province,address.postal_code].filter(v=>typeof v==='string'&&v.trim()).join(', ');
 const isCod=order?.payment_provider?.toLowerCase().includes('cash on delivery')??false;const paid=order?.payment_status==='paid';const failed=['failed','refunded'].includes(order?.payment_status??'');
 return <section className={styles.page} aria-live="polite"><div className={styles.brand}><img src={logo} alt="FHILAR"/></div>
  {loading?<div className={styles.state}><span className={styles.spinner}/><p>Retrieving your order securely…</p></div>:error?<div className={styles.state}><div className={styles.stateIcon}>!</div><h1>Order details</h1><p>{error}</p><button className={styles.secondary} onClick={()=>{window.location.hash='/account';}}>View account</button></div>:order?<article className={styles.card}>
   <div className={styles.successMark} aria-label="Order submitted">{failed?'!':'✓'}</div><p className={styles.eyebrow}>{failed?'PAYMENT NEEDS ATTENTION':paid?'PAYMENT CONFIRMED':'ORDER RECEIVED'}</p>
   <h1>{failed?'Payment needs attention':'Thank you for your order!'}</h1>
   <p className={styles.intro}>{paid?'Your payment has been verified and your order is confirmed.':isCod?'Your order has been successfully placed. Please pay when your delivery arrives.':'Your order has been saved. We are waiting for PayMongo to verify your payment; refresh this page to see the latest status.'}</p>
   <div className={styles.reference}><span>ORDER REFERENCE</span><strong>{order.order_number}</strong><small>Placed {new Date(order.created_at).toLocaleString('en-PH',{dateStyle:'medium',timeStyle:'short'})}</small></div>
   <div className={styles.statusRows}><div><span>Order status</span><strong>{title(order.status)}</strong></div><div><span>Payment status</span><strong className={paid?styles.paid:failed?styles.failed:styles.pending}>{title(order.payment_status)}</strong></div><div><span>Payment method</span><strong>{isCod?'Cash on Delivery':'Online payment'}</strong></div></div>
   <section className={styles.items}><h2>Order summary</h2>{items.map(item=><div className={styles.item} key={item.id}><div><strong>{item.product_name_snapshot}</strong>{item.variant_name_snapshot&&<small>{item.variant_name_snapshot}</small>}<small>Qty {item.quantity} · {money(item.unit_price,order.currency)}</small></div><b>{money(item.line_total,order.currency)}</b></div>)}
    <div className={styles.totalLine}><span>Subtotal</span><b>{money(order.subtotal,order.currency)}</b></div><div className={styles.totalLine}><span>Shipping</span><b>{Number(order.shipping_amount)===0?'To be confirmed':money(order.shipping_amount,order.currency)}</b></div><div className={styles.totalLine+' '+styles.grand}><span>Total</span><strong>{money(order.total_amount,order.currency)}</strong></div>
   </section>
   {addressText&&<section className={styles.address}><h2>Delivery address</h2><p>{typeof address.recipient_name==='string'?address.recipient_name:''}</p><p>{addressText}</p>{typeof address.contact_number==='string'&&<p>{address.contact_number}</p>}</section>}
   {order.payment_status!=='paid'&&!isCod&&<button className={styles.secondary} onClick={()=>setRefresh(v=>v+1)}>Refresh payment status</button>}
   <div className={styles.actions}><button className={styles.primary} onClick={()=>{window.location.hash='/home';}}>Continue shopping</button><button className={styles.secondary} onClick={()=>{window.location.hash='/account/orders';}}>View my orders</button></div>
  </article>:null}
 </section>;
}
