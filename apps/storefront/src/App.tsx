import { useState } from 'react';
import styles from './App.module.css';
import { Catalog } from './Catalog';
import logo from '../../../fhilar1.png';

const collections = [
  {
    title: 'Everyday, elevated',
    subtitle: 'Pieces that make getting dressed feel effortless.',
    image: 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1100&q=85',
    alt: 'Editorial fashion portrait in neutral tailoring',
    link: 'Explore the edit',
  },
  {
    title: 'Soft structure',
    subtitle: 'A balance of ease, shape and quiet confidence.',
    image: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1100&q=85',
    alt: 'Neutral wardrobe styling in a bright studio',
    link: 'Discover the collection',
  },
];

export function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);

  return (
    <div className={styles.siteShell}>
      <div className={styles.announcement}>Elevated everyday basics, made for you.</div>
      <header className={styles.header}>
        <button className={styles.menuButton} type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          <span className={styles.menuIcon} aria-hidden="true"><i /><i /></span><span>{menuOpen ? 'Close' : 'Menu'}</span>
        </button>
        <a className={styles.brand} href="#home" aria-label="FHILAR home"><img src={logo} alt="FHILAR" /></a>
        <nav className={styles.headerActions} aria-label="Store actions"><a className={styles.searchLink} href="#collections">Discover</a><button className={styles.bagButton} type="button" onClick={() => setBagOpen((open) => !open)} aria-expanded={bagOpen}>Bag <span>(0)</span></button></nav>
      </header>
      {menuOpen && <nav className={styles.menuPanel} aria-label="Main navigation"><a href="#collections" onClick={() => setMenuOpen(false)}>Collections</a><a href="#story" onClick={() => setMenuOpen(false)}>Our approach</a><a href="#newsletter" onClick={() => setMenuOpen(false)}>Stay in touch</a></nav>}
      {bagOpen && <aside className={styles.bagPanel} aria-live="polite"><button type="button" className={styles.panelClose} onClick={() => setBagOpen(false)} aria-label="Close bag">×</button><p className={styles.panelEyebrow}>Your bag</p><h2>A little room for something lovely.</h2><p>Your bag is currently empty.</p><a href="#collections" onClick={() => setBagOpen(false)}>Explore the edit <span>↗</span></a></aside>}
      <main>
        <section className={styles.hero} id="home">
          <div className={styles.heroCopy}><p className={styles.kicker}>A considered wardrobe</p><h1>Less, but<br /><em>lovelier.</em></h1><p className={styles.heroDescription}>Elevated everyday basics, made for you.</p><a className={styles.primaryLink} href="#collections">Explore FHILAR <span>↗</span></a><span className={styles.heroIndex}>01 / THE FHILAR EDIT</span></div>
          <div className={styles.heroVisual}><img src="https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1500&q=90" alt="Fashion editorial featuring understated contemporary styling" /><span className={styles.imageNote}>Elevated everyday basics, made for you.</span></div><div className={styles.heroVertical}>STYLE, WITH INTENTION</div>
        </section>
        <section className={styles.introBand} id="story"><p>Our point of view</p><h2>Personal style isn't about having more.<br /><em>It's about finding what feels like you.</em></h2><span>FHILAR is an invitation to dress with intention, move with ease, and make the everyday your own.</span></section>
        <section className={styles.collections} id="collections"><div className={styles.sectionHeading}><div><p className={styles.kicker}>The wardrobe notes</p><h2>Find your <em>feeling.</em></h2></div><span>Curated with care · 02</span></div><div className={styles.collectionGrid}>{collections.map((item, index) => <article className={styles.collectionCard} key={item.title}><a href="#newsletter" className={styles.collectionImage}><img src={item.image} alt={item.alt} loading="lazy" /><span className={styles.imageArrow}>↗</span></a><div className={styles.collectionMeta}><span>0{index + 1} / THE EDIT</span><h3>{item.title}</h3><p>{item.subtitle}</p><a href="#newsletter">{item.link} <span>→</span></a></div></article>)}</div></section>
        <Catalog />
        <section className={styles.newsletter} id="newsletter"><p className={styles.kicker}>A note from FHILAR</p><h2>Good things, <em>occasionally.</em></h2><p>Our next chapter is taking shape. Stay close for new arrivals and thoughtful updates.</p><a className={styles.newsletterLink} href="https://www.instagram.com/fhilarapparel/" target="_blank" rel="noreferrer">Follow along on Instagram <span>↗</span></a></section>
      </main>
      <footer className={styles.footer}><a href="#home" className={styles.footerBrand}><img src={logo} alt="FHILAR" /></a><span>Considered, always.</span><a href="https://www.instagram.com/fhilarapparel/" target="_blank" rel="noreferrer">Instagram ↗</a><small>© {new Date().getFullYear()} FHILAR</small></footer>
    </div>
  );
}
