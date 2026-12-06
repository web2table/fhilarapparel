import { useState } from 'react';
import styles from './App.module.css';
import { Catalog } from './Catalog';
import logo from '../../../fhilar1.png';

export function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);

  return (
    <div className={styles.siteShell}>
      <header className={styles.header}>
        <button className={styles.menuButton} type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          <span className={styles.menuIcon} aria-hidden="true"><i /><i /></span><span>{menuOpen ? 'Close' : 'Menu'}</span>
        </button>
        <a className={styles.brand} href="#home" aria-label="FHILAR home"><img src={logo} alt="FHILAR" /></a>
        <nav className={styles.headerActions} aria-label="Store actions"><a className={styles.searchLink} href="#shop">Shop</a><button className={styles.bagButton} type="button" onClick={() => setBagOpen((open) => !open)} aria-expanded={bagOpen}>Bag <span>(0)</span></button></nav>
      </header>
      {menuOpen && <nav className={styles.menuPanel} aria-label="Main navigation"><a href="#shop" onClick={() => setMenuOpen(false)}>Shop</a><a href="https://www.instagram.com/fhilarapparel/" target="_blank" rel="noreferrer">Instagram</a></nav>}
      {bagOpen && <aside className={styles.bagPanel} aria-live="polite"><button type="button" className={styles.panelClose} onClick={() => setBagOpen(false)} aria-label="Close bag">×</button><p className={styles.panelEyebrow}>Your bag</p><h2>Your bag is empty.</h2><p>Browse the catalog to see available products.</p><a href="#shop" onClick={() => setBagOpen(false)}>Browse catalog <span>↗</span></a></aside>}
      <main id="home">
        <section className={styles.hero}>
          <div className={styles.heroCopy}><p className={styles.kicker}>FHILAR APPAREL</p><h1>FHILAR</h1><p className={styles.heroDescription}>Storefront layout preview — placeholder content.</p><a className={styles.primaryLink} href="#shop">Shop products <span>↗</span></a></div>
        </section>
        <Catalog />
      </main>
      <footer className={styles.footer}><a href="#home" className={styles.footerBrand}><img src={logo} alt="FHILAR" /></a><a href="https://www.instagram.com/fhilarapparel/" target="_blank" rel="noreferrer">Instagram ↗</a><small>© {new Date().getFullYear()} FHILAR Apparel</small></footer>
    </div>
  );
}
