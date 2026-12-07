import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckoutSavedAddress } from './AddressLookup';
import styles from './Checkout.module.css';
import type { BagAddition } from './Catalog';
import { supabase } from './lib/supabase';

type Props = {
  items: BagAddition[];
  subtotal: number;
  onBackToShop: () => void;
  onChangeQuantity: (variantId: string, quantity: number) => void;
  onRemoveItem: (variantId: string) => void;
  onOrderPlaced: (variantIds: string[]) => void;
};
const money=(value:number)=>new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'}).format(value);
export function Checkout({items,subtotal,onOrderPlaced}:Props){
 const [error,setError]=useState(''),[paymentMethod,setPaymentMethod]=useState<'cod'|'online'>('online'),[notes,setNotes]=useState(''),[busy,setBusy]=useState(false),[placedOrder,setPlacedOrder]=useState(''),[notice,setNotice]=useState('');
 const pollStarted=useRef(false);
 const hashParams=new URLSearchParams(window.location.hash.split('?')[1]??'');
 const returnStatus=hashParams.get('payment'),returnOrder=hashParams.get('order');
 useEffect(()=>{
  if(returnStatus!=='success'||!returnOrder||!supabase||pollStarted.current)return;
  pollStarted.current=true;let active=true;let attempts=0;
  setNotice('PayMongo returned you to FHILAR. Verifying payment securely…');
  const check=async()=>{if(!active)return;attempts++;const {data,error}=await supabase.from('orders').select('payment_status,status').eq('order_number',returnOrder).maybeSingle();
   if(!active)return;
   if(!error&&data?.payment_status==='paid'){setNotice('Payment verified. Your order is confirmed.');setPlacedOrder(returnOrder);onOrderPlaced(items.map(i=>i.variantId));return;}
   if(attempts<12)window.setTimeout(check,2500);else setNotice('Payment is still being verified. Your order is saved; check Order History shortly.');
  };void check();return()=>{active=false;};
 },[returnStatus,returnOrder]);
 if(!items.length)return null;
 const submit=async(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();setError('');setNotice('');
  if(!supabase){setError('Checkout is temporarily unavailable. Please try again later.');return;}
  setBusy(true);
  try{
   const {data:{session},error:sessionError}=await supabase.auth.getSession();
   if(sessionError||!session){setError('Your session expired. Please sign in again.');setBusy(false);return;}
   const {data,error:invokeError}=await supabase.functions.invoke('create-paymongo-checkout',{body:{payment_method:paymentMethod,items:items.map(i=>({variant_id:i.variantId,quantity:i.quantity})),notes}});
   if(invokeError||data?.error){setError(data?.error??invokeError?.message??'Could not submit your order.');setBusy(false);return;}
   if(paymentMethod==='online'){
    if(typeof data?.checkout_url!=='string'){setError('PayMongo did not return a secure checkout URL.');setBusy(false);return;}
    setNotice('Redirecting securely to PayMongo…');window.location.assign(data.checkout_url);return;
   }
   setPlacedOrder(String(data.order_number??''));setNotice('Cash-on-delivery order placed successfully.');setBusy(false);onOrderPlaced(items.map(i=>i.variantId));
  }catch(e){setError(e instanceof Error?e.message:'Unexpected checkout error. Please retry.');setBusy(false);}
 };
 return <section className={styles.checkout}><form className={styles.layout} onSubmit={submit}>
  <div className={styles.checkoutSections}>
   <section className={styles.checkoutCard}><div className={styles.sectionHeading}><span>01</span><h2>Shipping information</h2></div><CheckoutSavedAddress/></section>
   <section className={styles.checkoutCard}><div className={styles.sectionHeading}><span>02</span><h2>Payment method</h2></div>
    <div className={styles.paymentMethods} role="radiogroup" aria-label="Payment method">
     <label className={styles.paymentOption}><input type="radio" name="paymentMethod" value="online" checked={paymentMethod==='online'} onChange={()=>setPaymentMethod('online')}/><span className={styles.paymentOptionCopy}><strong>Online payment · PayMongo</strong><small>Secure checkout using supported cards, GCash and QR Ph methods.</small></span></label>
     <label className={styles.paymentOption}><input type="radio" name="paymentMethod" value="cod" checked={paymentMethod==='cod'} onChange={()=>setPaymentMethod('cod')}/><span className={styles.paymentOptionCopy}><strong>Cash on delivery</strong><small>Pay when your order is delivered.</small></span></label>
    </div>
    <label className={styles.notes}>Order notes <span>Optional</span><textarea rows={3} maxLength={2000} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Anything we should know about your order?"/></label>
   </section>
  </div>
  <aside className={styles.summary}><div className={styles.summaryTop}><p className={styles.eyebrow}>ORDER SUMMARY</p></div><div className={styles.summaryItems}>{items.map(item=><article className={styles.item} key={item.variantId}><div className={styles.itemCopy}><strong>{item.name}</strong><small>{item.variantLabel||'Standard'} · Qty {item.quantity}</small></div><b>{money(item.unitPrice*item.quantity)}</b></article>)}</div><div className={styles.totals}><div><span>Subtotal</span><b>{money(subtotal)}</b></div><div><span>Shipping</span><span>Confirmed before payment</span></div></div><div className={styles.total}><span>Total before shipping</span><strong>{money(subtotal)}</strong></div><button className={`${styles.primary} ${styles.placeOrder}`} type="submit" disabled={busy||Boolean(placedOrder)}>{busy?'Processing…':paymentMethod==='online'?'Continue to PayMongo':'Place COD order'}</button>{error&&<p className={styles.error} role="alert">{error}</p>}{notice&&<p className={styles.notice} role="status">{notice}</p>}{placedOrder&&<p className={styles.notice}>Order reference: <strong>{placedOrder}</strong></p>}</aside>
 </form></section>;
}
