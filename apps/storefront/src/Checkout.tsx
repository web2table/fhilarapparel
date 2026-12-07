import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from './lib/supabase';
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

export function Checkout({items,subtotal,onBackToShop,onChangeQuantity,onRemoveItem}:Props) {
  const [notice,setNotice] = useState('');
  const [delivery,setDelivery] = useState('standard');
  const [form,setForm] = useState({firstName:'',lastName:'',email:'',phone:'',address:'',barangay:'',city:'',province:'',postalCode:'',notes:''});
  useEffect(()=>{\n    if(!supabase)return;\n    let cancelled=false;\n    const applySavedContact=(user:import('@supabase/supabase-js').User|null)=>{\n      if(!user||cancelled)return;\n      const metadata=user.user_metadata??{};\n      const firstName=String(metadata.first_name??'').trim();\n      const lastName=String(metadata.last_name??'').trim();\n      const fullName=String(metadata.full_name??'').trim().split(/\\s+/);\n      setForm(current=>({...current,firstName:current.firstName||firstName||fullName[0]||'',lastName:current.lastName||lastName||(fullName.length>1?fullName.slice(1).join(' '):''),email:current.email||user.email||'',phone:current.phone||String(metadata.phone??'')}));\n    };\n    supabase.auth.getUser().then(({data,error})=>{if(!error)applySavedContact(data.user);});\n    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>applySavedContact(session?.user??null));\n    return()=>{cancelled=true;subscription.unsubscribe();};\n  },[]);
  const update = (field:keyof typeof form,value:string) => setForm(current=>({...current,[field]:value}));
  const submit = (event:FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice('Your details are validated. Payment and order submission will be connected in the next step.');
  };

  if(!items.length) return <section className={styles.checkout}><button className={styles.back} type="button" onClick={onBackToShop}>← <span>Back to shop</span></button><div className={styles.empty}><p className={styles.eyebrow}>CHECKOUT</p><h1>Your bag is empty.</h1><p>Add a few favorites before checking out.</p><button className={styles.primary} type="button" onClick={onBackToShop}>Explore the collection <span>↗</span></button></div></section>;

  return <section className={styles.checkout}>
    <form className={styles.layout} onSubmit={submit}>
      <div className={styles.details}>
        <section className={styles.section}><div className={styles.sectionHeading}><span>01</span><h2>Contact information</h2></div>
          <div className={styles.fields}><label className={styles.full}>Email address<input type="email" autoComplete="email" required value={form.email} onChange={e=>update('email',e.target.value)} placeholder="you@example.com"/></label><label>First name<input required autoComplete="given-name" value={form.firstName} onChange={e=>update('firstName',e.target.value)} /></label><label>Last name<input required autoComplete="family-name" value={form.lastName} onChange={e=>update('lastName',e.target.value)} /></label><label className={styles.full}>Mobile number<input type="tel" autoComplete="tel" required value={form.phone} onChange={e=>update('phone',e.target.value)} placeholder="+63 9XX XXX XXXX"/></label></div>
        </section>
        <section className={styles.section}><div className={styles.sectionHeading}><span>02</span><h2>Delivery address</h2></div>
          <div className={styles.fields}><label className={styles.full}>Street address, building, unit<input required autoComplete="street-address" value={form.address} onChange={e=>update('address',e.target.value)} placeholder="House no., street, unit"/></label><label>Barangay<input required value={form.barangay} onChange={e=>update('barangay',e.target.value)}/></label><label>City / Municipality<input required autoComplete="address-level2" value={form.city} onChange={e=>update('city',e.target.value)}/></label><label>Province<input required autoComplete="address-level1" value={form.province} onChange={e=>update('province',e.target.value)}/></label><label>Postal code<input required inputMode="numeric" autoComplete="postal-code" value={form.postalCode} onChange={e=>update('postalCode',e.target.value)}/></label></div>
        </section>
        <section className={styles.section}><div className={styles.sectionHeading}><span>03</span><h2>Delivery preference</h2></div><div className={styles.deliveryOptions}><label className={delivery==='standard'?styles.selected:''}><input type="radio" name="delivery" value="standard" checked={delivery==='standard'} onChange={()=>setDelivery('standard')}/><span><strong>Standard delivery</strong><small>Shipping fee confirmed before payment</small></span><b>To be calculated</b></label><label className={delivery==='priority'?styles.selected:''}><input type="radio" name="delivery" value="priority" checked={delivery==='priority'} onChange={()=>setDelivery('priority')}/><span><strong>Priority delivery</strong><small>Availability and fee to be confirmed</small></span><b>To be calculated</b></label></div><label className={styles.notes}>Order notes <span>Optional</span><textarea rows={3} value={form.notes} onChange={e=>update('notes',e.target.value)} placeholder="Anything we should know about your delivery?"/></label></section>
      </div>
      <aside className={styles.summary}><div className={styles.summaryTop}><p className={styles.eyebrow}>YOUR ORDER</p><span>{items.reduce((n,item)=>n+item.quantity,0)} items</span></div><div className={styles.summaryItems}>{items.map(item=><article className={styles.item} key={item.variantId}><div className={styles.itemCopy}><strong>{item.name}</strong><small>{item.variantLabel||'Standard'}</small><div className={styles.quantity}><button type="button" aria-label={'Decrease '+item.name} disabled={item.quantity<=1} onClick={()=>onChangeQuantity(item.variantId,item.quantity-1)}>−</button><span>{item.quantity}</span><button type="button" aria-label={'Increase '+item.name} onClick={()=>onChangeQuantity(item.variantId,item.quantity+1)}>+</button><button className={styles.remove} type="button" onClick={()=>onRemoveItem(item.variantId)}>Remove</button></div></div><b>{money(item.unitPrice*item.quantity)}</b></article>)}</div><div className={styles.totals}><div><span>Subtotal</span><b>{money(subtotal)}</b></div><div><span>Shipping</span><span>Calculated next</span></div></div><div className={styles.total}><span>Total before shipping</span><strong>{money(subtotal)}</strong></div><button className={styles.primary} type="submit">Continue to payment <span>→</span></button><p className={styles.disclaimer}>No payment is collected on this page yet. You’ll review shipping and payment once those steps are connected.</p>{notice&&<p className={styles.notice} role="status">{notice}</p>}</aside>
    </form>
  </section>;
}
