import { useEffect, useState } from 'react';
import styles from './App.module.css';
import { Catalog, type BagAddition } from './Catalog';
import { Checkout } from './Checkout';
import { CartPage } from './CartPage';
import { AccountPanel } from './AccountPanel';
import { ManagementWorkspacePortal } from './ManagementWorkspace';
import { supabase } from './lib/supabase';
import logo from '../../../fhilar1.png';

const STORAGE_KEY = 'fhilar-bag-v1';

function isAccountLocation() {
  const hashRoute = window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  return hashRoute === 'account';
}

function isCartLocation() {
  const hashRoute = window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  return hashRoute === 'cart';
}

function isCheckoutLocation() {
  const hashRoute = window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  return hashRoute === 'checkout';
}

function isManagementLocation() {
  const path = window.location.pathname.replace(/\/$/, '');
  const hashRoute = window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  return path === '/management' || hashRoute === 'management';
}

function readBag(): BagAddition[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item.variantId === 'string' && typeof item.productId === 'string' && typeof item.quantity === 'number' && item.quantity > 0 && typeof item.unitPrice === 'number');
  } catch { return []; }
}

export function App() {
  const [headerSearchOpen,setHeaderSearchOpen]=useState(false);
  const [mobileMenuOpen,setMobileMenuOpen]=useState(false);
  const [searchTerm,setSearchTerm]=useState('');
  const [accountOpen, setAccountOpen] = useState(() => isAccountLocation());
  const [checkoutOpen, setCheckoutOpen] = useState(() => isCheckoutLocation());
  const [cartPage, setCartPage] = useState(() => isCartLocation());
  const [authenticated, setAuthenticated] = useState(false);
  const [managementRoute, setManagementRoute] = useState(() => isManagementLocation());
  const [bagItems, setBagItems] = useState<BagAddition[]>(readBag);
  const [productImageMap, setProductImageMap] = useState<Record<string, string>>({});

  useEffect(() => {
    const syncRoutes = () => { setManagementRoute(isManagementLocation()); setAccountOpen(isAccountLocation()); setCheckoutOpen(isCheckoutLocation()); setCartPage(isCartLocation()); };
    window.addEventListener('hashchange', syncRoutes);
    window.addEventListener('popstate', syncRoutes);
    syncRoutes();
    return () => { window.removeEventListener('hashchange', syncRoutes); window.removeEventListener('popstate', syncRoutes); };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const routeByRole = (session: import('@supabase/supabase-js').Session | null) => {
      setAuthenticated(Boolean(session));
      // Management accounts should enter their workspace automatically after auth,
      // regardless of whether sign-in originated from the storefront account panel.
      if (session?.user.app_metadata?.role === 'management' && !isManagementLocation()) {
        window.location.hash = '/management';
      }
    };
    supabase.auth.getSession().then(({data}) => routeByRole(data.session));
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>routeByRole(session));
    return ()=>subscription.unsubscribe();
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(bagItems)); } catch { /* storage may be disabled */ }
  }, [bagItems]);

  // Backfill thumbnails for cart entries saved before imageUrl was persisted.
  useEffect(() => {
    if (!Object.keys(productImageMap).length) return;
    setBagItems(current => current.map(item => !item.imageUrl && productImageMap[item.productId]
      ? { ...item, imageUrl: productImageMap[item.productId] }
      : item));
  }, [productImageMap]);

  // Dedicated management-only route; customer account and System Admin stay separate.
  if (managementRoute) return <ManagementWorkspacePortal />;

  const bagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);
  const bagSubtotal = bagItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const addToBag = (addition: BagAddition) => setBagItems((current) => {
    const existing = current.find((item) => item.variantId === addition.variantId);
    return existing
      ? current.map((item) => item.variantId === addition.variantId ? { ...item, imageUrl: addition.imageUrl ?? item.imageUrl, quantity: item.quantity + addition.quantity } : item)
      : [...current, addition];
  });
  const changeQuantity = (variantId:string, next:number) => setBagItems((current) => current.map((item) => item.variantId === variantId ? {...item,quantity:Math.max(1,Math.min(99,Math.floor(next)||1))} : item));
  const removeItem = (variantId:string) => setBagItems((current) => current.filter((item) => item.variantId !== variantId));

  return (
    <div className={styles.siteShell}>
      <header className={styles.header}>
        {!accountOpen&&<button className={styles.mobileMenuToggle} type="button" aria-label={mobileMenuOpen?"Close navigation":"Open navigation"} aria-expanded={mobileMenuOpen} onClick={()=>setMobileMenuOpen(open=>!open)}><svg viewBox="0 0 24 24" aria-hidden="true">{mobileMenuOpen?<path d="M5 5l14 14M19 5L5 19"/>:<path d="M3 6h18M3 12h18M3 18h18"/>}</svg></button>}
        <a className={styles.brand} href="#/home" aria-label="FHILAR home" onClick={(event) => { event.preventDefault(); const url = new URL(window.location.href); url.searchParams.delete("product"); url.hash = "/home"; window.history.pushState({}, "", url); window.dispatchEvent(new PopStateEvent("popstate")); window.dispatchEvent(new HashChangeEvent("hashchange")); window.scrollTo({ top: 0, behavior: "auto" }); }}><img src={logo} alt="FHILAR" /></a>
        {!accountOpen&&mobileMenuOpen&&<nav className={styles.mobileNavPanel} aria-label="Mobile store navigation"><a href="#shop-products" onClick={()=>setMobileMenuOpen(false)}>Shop</a><a href="#new-arrivals" onClick={()=>setMobileMenuOpen(false)}>New Arrivals</a><a href="#best-sellers" onClick={()=>setMobileMenuOpen(false)}>Best Sellers</a><a href="#campaign" onClick={()=>setMobileMenuOpen(false)}>Campaigns</a></nav>}
        {!accountOpen&&<nav className={styles.storeNav} aria-label="Store navigation"><a href="#shop-products">Shop</a><a href="#new-arrivals">New Arrivals</a><a href="#best-sellers">Best Sellers</a><a href="#campaign">Campaigns</a><span className={styles.searchControl}>{headerSearchOpen&&<input className={styles.headerSearchInput} autoFocus type="search" value={searchTerm} onChange={event=>setSearchTerm(event.target.value)} placeholder="Search products…" aria-label="Search products"/>}<button className={styles.navSearchButton} type="button" aria-label="Search products" title="Search products" aria-expanded={headerSearchOpen} onClick={()=>setHeaderSearchOpen(open=>!open)}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg></button></span></nav>}
        <nav className={styles.headerActions} aria-label={accountOpen ? "Account actions" : "Store actions"}>
          {!accountOpen&&<span className={styles.mobileSearchControl}><button className={styles.iconAction} type="button" aria-label="Search products" aria-expanded={headerSearchOpen} onClick={()=>setHeaderSearchOpen(open=>!open)}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg></button></span>}
          {accountOpen ? <button className={styles.iconAction} type="button" onClick={async () => { if (supabase) await supabase.auth.signOut(); setAuthenticated(false); setAccountOpen(false); window.location.hash = '/home'; }} aria-label="Sign out" title="Sign out"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5"/><path d="M14 8l4 4-4 4M8 12h10"/></svg></button> : <><button className={styles.iconAction} type="button" onClick={() => { window.location.hash = '/cart'; }} aria-label={`Shopping cart, ${bagCount} items`} title="Shopping cart"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h9.4a2 2 0 0 0 1.9-1.4L22 8H6"/><circle cx="9.5" cy="20" r="1.2"/><circle cx="18" cy="20" r="1.2"/></svg>{bagCount > 0 && <span className={styles.bagCount}>{bagCount}</span>}</button><button className={styles.iconAction} type="button" onClick={() => { window.location.hash = '/account'; setAccountOpen(true); }} aria-label="Account" title="Account"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.25"/><path d="M5 20a7 7 0 0 1 14 0"/></svg></button></>}
        </nav>
      </header>
      {!accountOpen&&headerSearchOpen&&<form className={styles.mobileSearchBar} role="search" onSubmit={event=>event.preventDefault()}><input autoFocus type="search" value={searchTerm} onChange={event=>setSearchTerm(event.target.value)} placeholder="Search products…" aria-label="Search products"/><button type="button" aria-label="Close search" onClick={()=>setHeaderSearchOpen(false)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></form>}
      {accountOpen ? <AccountPanel onClose={() => { setAccountOpen(false); if (isAccountLocation()) window.location.hash = '/home'; }} /> : <>
      <main className={styles.main} id={checkoutOpen ? 'checkout' : cartPage ? 'cart' : 'home'}>{cartPage ? <CartPage items={bagItems} subtotal={bagSubtotal} onChangeQuantity={changeQuantity} onRemoveItem={removeItem} onContinueShopping={() => { window.location.hash = '/home'; }} onCheckout={() => { window.location.hash = '/checkout'; }} /> : checkoutOpen ? <Checkout items={bagItems} subtotal={bagSubtotal} onBackToShop={() => { setCheckoutOpen(false); window.location.hash = '/home'; }} onChangeQuantity={changeQuantity} onRemoveItem={removeItem} /> : <Catalog searchTerm={searchTerm} onAddToBag={addToBag} onProductImagesLoaded={setProductImageMap} isAuthenticated={authenticated} onRequireAuth={() => setAccountOpen(true)} />}</main>
      <footer className={styles.footer}><a href="#home" className={styles.footerBrand}><img src={logo} alt="FHILAR" /><span className={styles.footerTagline}>elevated everyday basics, made for you</span></a><div className={styles.footerSocialBlock}><p className={styles.followUs}>Follow us</p><nav className={styles.socialLinks} aria-label="Follow FHILAR Apparel"><a href="https://www.facebook.com/fhilarapparel" target="_blank" rel="noreferrer" aria-label="Facebook" title="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 21v-8h2.7l.4-3.1h-3.1V8c0-.9.3-1.5 1.6-1.5h1.7V3.7c-.3 0-1.4-.1-2.6-.1-2.6 0-4.4 1.6-4.4 4.5v1.8H7v3.1h2.8v8h3.7Z" fill="currentColor"/></svg></a><a href="https://www.tiktok.com/@fhilarapparel" target="_blank" rel="noreferrer" aria-label="TikTok" title="TikTok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.6 3c.3 2.3 1.6 3.7 3.9 3.9v3.2a8.1 8.1 0 0 1-3.9-1.2v6.3a6.1 6.1 0 1 1-6.1-6.1c.5 0 1 .1 1.5.2v3.4a2.8 2.8 0 1 0 1.3 2.4V3h3.3Z" fill="currentColor"/></svg></a><a href="https://www.instagram.com/fhilarapparel/" target="_blank" rel="noreferrer" aria-label="Instagram" title="Instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" strokeWidth="1.8"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8"/><circle cx="17.7" cy="6.6" r="1.1" fill="currentColor"/></svg></a></nav></div><small>© {new Date().getFullYear()} FHILAR Apparel</small></footer>
      </>}
    </div>
  );
}
