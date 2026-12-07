import styles from './CartPage.module.css';
import type { BagAddition } from './Catalog';

type Props = {
  items: BagAddition[];
  subtotal: number;
  onChangeQuantity: (variantId: string, quantity: number) => void;
  onRemoveItem: (variantId: string) => void;
  onContinueShopping: () => void;
  onCheckout: () => void;
};

const money = (value:number) => new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'}).format(value);

export function CartPage({items,subtotal,onChangeQuantity,onRemoveItem,onContinueShopping,onCheckout}:Props) {
  const count = items.reduce((sum,item)=>sum+item.quantity,0);
  return <section className={styles.cart} aria-labelledby="cart-title">
    <div className={styles.intro}><p className={styles.eyebrow}>FHILAR · YOUR SELECTION</p><h1 id="cart-title">Your bag.</h1><p>Considered pieces, collected just for you.</p></div>
    <button className={styles.continue} type="button" onClick={onContinueShopping}>← Continue shopping</button>
    {!items.length ? <div className={styles.empty}><p className={styles.eyebrow}>A LITTLE SPACE FOR SOMETHING LOVELY</p><h2>Your bag is waiting.</h2><p>Discover everyday pieces and find something that feels like you.</p><button className={styles.primary} type="button" onClick={onContinueShopping}>Explore the collection <span>↗</span></button></div> : <div className={styles.layout}>
      <div className={styles.items}><div className={styles.itemsHeading}><span>Item</span><span>{count} {count===1?'piece':'pieces'}</span></div>
        {items.map(item=><article className={styles.line} key={item.variantId}>
          <div className={styles.product}>
            <div className={styles.image}>{item.imageUrl?<img src={item.imageUrl} alt={item.name}/>:<span aria-hidden="true"/>}</div>
            <div className={styles.details}><h2>{item.name}</h2><p>{item.variantLabel||'Standard'}</p><span className={styles.unit}>{money(item.unitPrice)}</span>
              <div className={styles.controls}><div className={styles.quantity} aria-label={'Quantity for '+item.name}><button type="button" disabled={item.quantity<=1} aria-label={'Decrease '+item.name} onClick={()=>onChangeQuantity(item.variantId,item.quantity-1)}>−</button><span>{item.quantity}</span><button type="button" disabled={item.quantity>=99} aria-label={'Increase '+item.name} onClick={()=>onChangeQuantity(item.variantId,item.quantity+1)}>+</button></div><button className={styles.remove} type="button" onClick={()=>onRemoveItem(item.variantId)}>Remove</button></div>
            </div>
          </div><strong className={styles.lineTotal}>{money(item.unitPrice*item.quantity)}</strong>
        </article>)}
      </div>
      <aside className={styles.summary}><p className={styles.eyebrow}>ORDER SUMMARY</p><div className={styles.summaryRow}><span>Subtotal · {count} {count===1?'item':'items'}</span><strong>{money(subtotal)}</strong></div><div className={styles.summaryRow}><span>Shipping</span><span>Calculated at checkout</span></div><div className={styles.total}><span>Total</span><strong>{money(subtotal)}</strong></div><p className={styles.note}>Shipping and any applicable fees are confirmed before payment.</p><button className={styles.primary} type="button" onClick={onCheckout}>Proceed to checkout <span>→</span></button><p className={styles.secure}>A thoughtful fit, from bag to doorstep.</p></aside>
    </div>}
  </section>;
}
