import { useState } from 'react';
import styles from './CartPage.module.css';
import type { BagAddition } from './Catalog';

type Props = {
  items: BagAddition[];
  onChangeQuantity: (variantId: string, quantity: number) => void;
  onRemoveItem: (variantId: string) => void;
  onContinueShopping: () => void;
  onCheckout: (selectedItems: BagAddition[]) => void;
};

const money = (value:number) => new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'}).format(value);

export function CartPage({items,onChangeQuantity,onRemoveItem,onContinueShopping,onCheckout}:Props) {
  const [selectedIds,setSelectedIds] = useState<Set<string>>(() => new Set(items.map(item=>item.variantId)));
  const count = items.reduce((sum,item)=>sum+item.quantity,0);
  const allSelected = items.length > 0 && items.every(item=>selectedIds.has(item.variantId));
  const toggleAll = (checked:boolean) => setSelectedIds(checked ? new Set(items.map(item=>item.variantId)) : new Set());
  const selectedItems = items.filter(item=>selectedIds.has(item.variantId));
  const selectedSubtotal = selectedItems.reduce((sum,item)=>sum+item.unitPrice*item.quantity,0);
  const selectedCount = selectedItems.reduce((sum,item)=>sum+item.quantity,0);
  return <section className={styles.cart} aria-labelledby="cart-title">
    {!items.length ? <div className={styles.empty}><p className={styles.eyebrow}>A LITTLE SPACE FOR SOMETHING LOVELY</p><h2>Your bag is waiting.</h2><p>Discover everyday pieces and find something that feels like you.</p><button className={styles.primary} type="button" onClick={onContinueShopping}>Explore the collection <span>↗</span></button></div> : <div className={styles.layout}>
      <div className={styles.items}><div className={styles.itemsHeading}><label className={styles.selectAll}><input type="checkbox" checked={allSelected} aria-label="Select all cart items for checkout" onChange={event=>toggleAll(event.target.checked)}/><span>Select all</span></label><span>{count} {count===1?'piece':'pieces'}</span></div>
        {items.map(item=><article className={styles.line} key={item.variantId}>
          <div className={styles.product}>
            <label className={styles.selectItem} title={'Select '+item.name+' for checkout'}><input type="checkbox" checked={selectedIds.has(item.variantId)} aria-label={'Select '+item.name+' for checkout'} onChange={event=>setSelectedIds(current=>{const next=new Set(current);if(event.target.checked)next.add(item.variantId);else next.delete(item.variantId);return next;})}/></label>
            <div className={styles.image}>{item.imageUrl?<img src={item.imageUrl} alt={item.name}/>:<span aria-hidden="true"/>}</div>
            <div className={styles.details}><h2>{item.name}</h2><p>{item.variantLabel||'Standard'}</p><span className={styles.unit}>{money(item.unitPrice)}</span>
              <div className={styles.controls}><div className={styles.quantity} aria-label={'Quantity for '+item.name}><button type="button" disabled={item.quantity<=1} aria-label={'Decrease '+item.name} onClick={()=>onChangeQuantity(item.variantId,item.quantity-1)}>−</button><span>{item.quantity}</span><button type="button" disabled={item.quantity>=99} aria-label={'Increase '+item.name} onClick={()=>onChangeQuantity(item.variantId,item.quantity+1)}>+</button></div><button className={styles.remove} type="button" aria-label={"Remove "+item.name+" from cart"} title="Remove item" onClick={()=>onRemoveItem(item.variantId)}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg></button></div>
            </div>
          </div><strong className={styles.lineTotal}>{money(item.unitPrice*item.quantity)}</strong>
        </article>)}
      </div>
      <aside className={styles.summary}><p className={styles.eyebrow}>ORDER SUMMARY</p><div className={styles.summaryRow}><span>Selected · {selectedCount} {selectedCount===1?'item':'items'}</span><strong>{money(selectedSubtotal)}</strong></div><div className={styles.summaryRow}><span>Shipping</span><span>Calculated at checkout</span></div><div className={styles.total}><span>Total</span><strong>{money(selectedSubtotal)}</strong></div><p className={styles.note}>Shipping and any applicable fees are confirmed before payment.</p><button className={styles.primary} type="button" disabled={!selectedItems.length} onClick={()=>onCheckout(selectedItems)}>Checkout{selectedItems.length? ` · ${selectedItems.length} selected`:''}</button>{!selectedItems.length&&<p className={styles.selectionHint} role="status">Select at least one item to continue.</p>}</aside>
    </div>}
  </section>;
}
