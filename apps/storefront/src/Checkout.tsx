import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from './lib/supabase';
import { CheckoutSavedAddress } from './AddressLookup';
import styles from './Checkout.module.css';
import type { BagAddition } from './Catalog';

type Props = {
  items: BagAddition[];
  subtotal: number;
  onBackToShop: () => void;
  onChangeQuantity: (variantId: string, quantity: number) => void;
  onRemoveItem: (variantId: string) => void;
};

const money = (value:number) => new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'}).format(value);

export function Checkout({items,subtotal,onBackToShop}:Props) {
  const [notice,setNotice] = useState('');
  const [paymentMethod,setPaymentMethod] = useState<'cod'|'online'>('cod');
  const [notes,setNotes] = useState('');
  const submit = (event:FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(`Your details are validated. Selected payment method: ${paymentMethod === 'cod' ? 'Cash on delivery' : 'Online payments'}. Order submission is not connected yet.`);
  };

  if(!items.length) return <section className={styles.checkout}><button className={styles.back} type="button" onClick={onBackToShop}>← <span>Back to shop</span></button><div className={styles.empty}><p className={styles.eyebrow}>CHECKOUT</p><h1>Your bag is empty.</h1><p>Add a few favorites before checking out.</p><button className={styles.primary} type="button" onClick={onBackToShop}>Explore the collection <span>↗</span></button></div></section>;

  return <section className={styles.checkout}>
    <form className={styles.layout} onSubmit={submit}>
      <div className={styles.details}>
        <section className={styles.section}><div className={styles.sectionHeading}><span>01</span><h2>Delivery address</h2></div>
          <CheckoutSavedAddress />
        </section>
        <section className={styles.section}><div className={styles.sectionHeading}><span>02</span><h2>Payment details</h2></div><div className={styles.paymentMethods} role="radiogroup" aria-label="Payment method"><label className={styles.paymentOption}><input type="radio" name="paymentMethod" value="cod" checked={paymentMethod==="cod"} onChange={()=>setPaymentMethod("cod")} /><span className={styles.paymentOptionCopy}><strong>Cash on delivery</strong><small>Pay when your order is delivered.</small></span></label><label className={styles.paymentOption}><input type="radio" name="paymentMethod" value="online" checked={paymentMethod==="online"} onChange={()=>setPaymentMethod("online")} /><span className={styles.paymentOptionCopy}><strong>Online payments</strong><small>Pay online using the available secure payment options.</small></span></label></div><label className={styles.notes}>Order notes <span>Optional</span><textarea rows={3} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Anything we should know about your order?"/></label></section>
      </div>
      <aside className={styles.summary}><div className={styles.summaryTop}><p className={styles.eyebrow}>ORDER SUMMARY</p></div><div className={styles.summaryItems}>{items.map(item=><article className={styles.item} key={item.variantId}><div className={styles.itemCopy}><strong>{item.name}</strong><small>{item.variantLabel||'Standard'}</small></div><b>{money(item.unitPrice*item.quantity)}</b></article>)}</div><div className={styles.totals}><div><span>Subtotal</span><b>{money(subtotal)}</b></div><div><span>Shipping</span><span>Calculated next</span></div></div><div className={styles.total}><span>Total before shipping</span><strong>{money(subtotal)}</strong></div><button className={`${styles.primary} ${styles.placeOrder}`} type="submit">Place Order</button>{notice&&<p className={styles.notice} role="status">{notice}</p>}</aside>
    </form>
  </section>;
}
