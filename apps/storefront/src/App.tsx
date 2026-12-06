import { useState } from 'react';
import styles from './App.module.css';
import { Catalog, type BagAddition } from './Catalog';
import logo from '../../../fhilar1.png';

export function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [bagItems, setBagItems] = useState<BagAddition[]>([]);
  const bagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);
  const bagSubtotal = bagItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const addToBag = (addition: BagAddition) => setBagItems((current) => {
    const existing = current.find((item) => item.variantId === addition.variantId);
    return existing
      ? current.map((item) => item.variantId === addition.variantId ? { ...item, quantity: item.quantity + addition.quantity } : item)
      : [...current, addition];
  });

  return (
    <div className={styles.siteShell}>
      <header className={styles.header}>
        <button className={styles.menuButton} type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          <span className={styles.menuIcon} aria-hidden="true"><i /><i /></span><span>{menuOpen ? 'Close' : 'Menu'}</span>
        </button>
        <a className={styles.brand} href="#home" aria-label="FHILAR home"><img src={logo} alt="FHILAR" /></a>
        <nav className={styles.headerActions} aria-label="Store actions"><a className={styles.searchLink} href="#shop">Shop</a><button className={styles.bagButton} type="button" onClick={() => setBagOpen((open) => !open)} aria-expanded={bagOpen}>Bag <span>({bagCount})</span></button></nav>
      </header>
      {menuOpen && <nav className={styles.menuPanel} aria-label="Main navigation"><a href="#shop" onClick={() => setMenuOpen(false)}>Shop</a><a href="https://www.instagram.com/fhilarapparel/" target="_blank" rel="noreferrer">Instagram</a></nav>}
      {bagOpen && <aside className={styles.bagPanel} aria-live="polite"><button type="button" className={styles.panelClose} onClick={() => setBagOpen(false)} aria-label="Close bag">×</button><p className={styles.panelEyebrow}>Your bag · {bagCount} {bagCount === 1 ? 'item' : 'items'}</p><h2>{bagItems.length ? 'Bag summary' : 'Your bag is empty.'}</h2>{bagItems.length === 0 ? <p>Browse the catalog to see available products.</p> : <div className={styles.bagLines}>{bagItems.map((item) => <div className={styles.bagLine} key={item.variantId}><div><strong>{item.name}</strong><small>{item.variantLabel || 'Standard'} · Qty {item.quantity}</small></div><span>{new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'}).format(item.unitPrice * item.quantity)}</span></div>)}<div className={styles.bagSubtotal}><span>Subtotal</span><strong>{new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'}).format(bagSubtotal)}</strong></div><p className={styles.bagDisclaimer}>Preview cart only. Checkout and payment have not been connected.</p></div>}<a href="#shop" onClick={() => setBagOpen(false)}>Continue shopping <span>↗</span></a></aside>}
      <main id="home">
        <section className={styles.hero}>
          <div className={styles.heroCopy}><p className={styles.kicker}>FHILAR APPAREL</p><h1>FHILAR</h1><p className={styles.heroDescription}>Storefront layout preview — placeholder content.</p><a className={styles.primaryLink} href="#shop">Shop products <span>↗</span></a></div>
        </section>
        <Catalog onAddToBag={addToBag} />
      </main>
      <footer className={styles.footer}><a href="#home" className={styles.footerBrand}><img src={logo} alt="FHILAR" /></a><a href="https://www.instagram.com/fhilarapparel/" target="_blank" rel="noreferrer">Instagram ↗</a><small>© {new Date().getFullYear()} FHILAR Apparel</small></footer>
    </div>
  );
}
