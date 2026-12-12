import { useCallback, useEffect, useState } from 'react';
import styles from './App.module.css';
import { Catalog, type BagAddition } from './Catalog';
import { MarketingHome } from './MarketingHome';
import { AnnouncementBar } from './AnnouncementBar';
import { AboutPage } from './AboutPage';
import { Checkout } from './Checkout';
import { OrderConfirmation } from './OrderConfirmation';
import { CartPage } from './CartPage';
import { AccountPanel, OrderDetailsPage } from './AccountPanel';
import { SharedFooter } from './SharedFooter';
import { ManagementWorkspacePortal } from './ManagementWorkspace';
import { FulfillmentWorkspace } from './FulfillmentWorkspace';
import { supabase } from './lib/supabase';
import logo from '../../../fhilar1.png';

const authConfirmationLanding = /(?:access_token=|type=(?:signup|email))/i.test(window.location.hash);

function isMarketingLocation() { const route=window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]; return (!route || route==='home') && !new URLSearchParams(window.location.search).has('product'); }

function isAboutLocation() { return window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] === 'about'; }

function isAccountLocation() {
  const segments = window.location.hash.replace(/^#\/?/, '').split(/[/?]/).filter(Boolean);
  return segments[0] === 'account' && segments.length === 1;
}

function isAccountRouteLocation() {
  return window.location.hash.replace(/^#\/?/, '').split(/[/?]/).filter(Boolean)[0] === 'account';
}

function isOrderDetailsLocation() {
  const segments = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return segments[0] === 'order' && Boolean(segments[1]);
}

function isCartLocation() {
  const hashRoute = window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  return hashRoute === 'cart';
}

function isOrderConfirmationLocation() {
  const hashRoute = window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  return hashRoute === 'order-confirmation';
}

function isFulfillmentLocation() { return window.location.hash.replace(/^#\\/?/, '').split(/[/?]/)[0] === 'fulfillment'; }\n\nfunction isManagementLocation() {
  const path = window.location.pathname.replace(/\/$/, '');
  const hashRoute = window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  return path === '/management' || hashRoute === 'management';
}

function isKnownHashRoute() {
  const route = window.location.hash.replace(/^#\/?/, '').split('?')[0].replace(/\/+$/, '');
  if (!route || ['home','shop','about','cart','order-confirmation','management','fulfillment'].includes(route)) return true;
  const parts = route.split('/').filter(Boolean);
  if (parts[0] === 'order' && parts.length === 2 && Boolean(parts[1])) return true;
  if (parts[0] !== 'account') return false;
  if (parts.length === 1) return true; // sign-in / create-account entry
  if (parts.length === 2 && ['orders','addresses','wishlist','legal'].includes(parts[1])) return true;
  if (parts.length === 3 && parts[1] === 'orders' && parts[2] === 'history') return true;
  return parts.length === 3 && parts[1] === 'legal' && ['privacy','returns','terms'].includes(parts[2]);
}


export function App() {
  const [marketingHome, setMarketingHome] = useState(() => isMarketingLocation());
  const [, setRouteRevision] = useState(0);
  const [cartDrawerOpen,setCartDrawerOpen]=useState(false);
  const [shopSearchOpen,setShopSearchOpen]=useState(false);
  const [shopSearchTerm,setShopSearchTerm]=useState('');
  const [accountMenuOpen,setAccountMenuOpen]=useState(false);
  const [mobileMenuOpen,setMobileMenuOpen]=useState(false);
  const navigateToRoute=(route:string)=>{setMobileMenuOpen(false);const url=new URL(window.location.href);url.searchParams.delete("product");url.hash=route;window.history.pushState({}, "", url);window.dispatchEvent(new PopStateEvent("popstate"));window.dispatchEvent(new HashChangeEvent("hashchange"));window.scrollTo({top:0,behavior:"auto"});};
  const navigateExplore=()=>{navigateToRoute("/home");requestAnimationFrame(()=>requestAnimationFrame(()=>document.getElementById("explore")?.scrollIntoView({behavior:"smooth",block:"start"})));};
  const [accountOpen, setAccountOpen] = useState(() => isAccountRouteLocation());
  const [orderDetailsOpen, setOrderDetailsOpen] = useState(() => isOrderDetailsLocation());
  const [wishlistProductSlug, setWishlistProductSlug] = useState(() => new URLSearchParams(window.location.search).get('product'));
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  useEffect(() => {
    const shouldLockPage = checkoutOpen || cartDrawerOpen;
    if (!shouldLockPage) return;
    const previousBodyOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
    };
  }, [checkoutOpen, cartDrawerOpen]);
  const [orderConfirmationOpen, setOrderConfirmationOpen] = useState(() => isOrderConfirmationLocation());
  const [authenticated, setAuthenticated] = useState(false);
  const [authResolved, setAuthResolved] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [managementRoute, setManagementRoute] = useState(() => isManagementLocation());\n  const [fulfillmentRoute, setFulfillmentRoute] = useState(() => isFulfillmentLocation());
  const [bagItems, setBagItems] = useState<BagAddition[]>([]);
  const [cartLoadedFor, setCartLoadedFor] = useState<string | null>(null);
  const [checkoutItems, setCheckoutItems] = useState<BagAddition[]>(() => {
    try {
      const saved = sessionStorage.getItem('fhilar-checkout-items');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.variantId === 'string' && typeof item.productId === 'string' && typeof item.quantity === 'number' && typeof item.unitPrice === 'number') as BagAddition[] : [];
    } catch { return []; }
  });
  const [productImageMap, setProductImageMap] = useState<Record<string, string>>({});
  const openWishlistProduct = useCallback((slug:string) => { const url = new URL(window.location.href); url.searchParams.set('product', slug); url.hash = '/home'; window.history.pushState({ productSlug: slug }, '', url); setAccountOpen(false); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo({ top: 0, behavior: 'auto' }); }, []);

  useEffect(() => {
    if (checkoutOpen && checkoutItems.length === 0) {
      // Checkout requires cart-selected items; never expose an empty checkout page.
      setCheckoutOpen(false); setCartDrawerOpen(true);
    }
  }, [checkoutOpen, checkoutItems.length]);

  useEffect(() => {
    const syncRoutes = () => { if (isCartLocation()) { setCartDrawerOpen(true); window.location.hash='/home'; return; } if (!isKnownHashRoute()) { window.location.hash='/home'; return; } setRouteRevision(revision=>revision+1); setMarketingHome(isMarketingLocation()); if(isMarketingLocation()||isAccountLocation())setShopSearchOpen(false); setCheckoutOpen(false); setManagementRoute(isManagementLocation()); setFulfillmentRoute(isFulfillmentLocation()); setAccountOpen(isAccountRouteLocation()); setOrderDetailsOpen(isOrderDetailsLocation()); setOrderConfirmationOpen(isOrderConfirmationLocation()); if(isAccountLocation()||isOrderConfirmationLocation())setCartDrawerOpen(false); const slug = new URLSearchParams(window.location.search).get('product'); setWishlistProductSlug(slug); };
    window.addEventListener('hashchange', syncRoutes);
    window.addEventListener('popstate', syncRoutes);
    syncRoutes();
    return () => { window.removeEventListener('hashchange', syncRoutes); window.removeEventListener('popstate', syncRoutes); };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const routeByRole = (session: import('@supabase/supabase-js').Session | null) => {
      setAuthenticated(Boolean(session));
      setUserId(session?.user.id ?? null);
      setAuthResolved(true);
      if (!session) setIsWishlisted(false);
      // Customer auth/verification returns to the storefront landing page.
      // The former signed-in /account overview route is no longer used.
      if (session && session.user.app_metadata?.role !== 'management' &&
          (authConfirmationLanding || isAccountLocation())) {
        window.location.hash = '/home';
      }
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
    let cancelled = false;
    const client = supabase;
    const slug = wishlistProductSlug;
    if (!client || !userId || !slug) {
      setIsWishlisted(false);
      return;
    }
    const loadWishlistState = async () => {
      const { data: product, error: productError } = await client
        .from('products').select('id').eq('slug', slug).maybeSingle();
      if (productError || !product) {
        if (!cancelled) setIsWishlisted(false);
        if (productError) console.error('Wishlist product lookup failed:', productError.message);
        return;
      }
      const { data, error } = await client
        .from('customer_wishlist')
        .select('product_id')
        .eq('user_id', userId)
        .eq('product_id', product.id)
        .maybeSingle();
      if (!cancelled) {
        setIsWishlisted(Boolean(data));
        if (error) console.error('Wishlist read failed:', error.message);
      }
    };
    void loadWishlistState();
    return () => { cancelled = true; };
  }, [userId, wishlistProductSlug]);

  useEffect(() => {
    let cancelled = false;
    setCartLoadedFor(null);
    const client = supabase;
    if (!client || !userId) {
      setBagItems([]);
      return;
    }
    const loadAccountCart = async () => {
      const { data, error } = await client.from('customer_cart_items')
        .select('product_id,variant_id,product_name,variant_label,unit_price,quantity,image_url')
        .eq('user_id', userId);
      if (cancelled) return;
      if (error) {
        console.error('Account cart load failed:', error.message);
        setBagItems([]);
        setCartLoadedFor(userId);
        return;
      }
      setBagItems((data ?? []).map(row => ({
        productId: row.product_id,
        variantId: row.variant_id,
        name: row.product_name,
        variantLabel: row.variant_label ?? '',
        unitPrice: Number(row.unit_price),
        quantity: Number(row.quantity),
        ...(row.image_url ? { imageUrl: row.image_url } : {}),
      })));
      setCartLoadedFor(userId);
    };
    void loadAccountCart();
    return () => { cancelled = true; };
  }, [userId]);

  useEffect(() => {
    const client = supabase;
    if (!client || !userId || cartLoadedFor !== userId) return;
    let cancelled = false;
    const persistAccountCart = async () => {
      if (bagItems.length) {
        const { error } = await client.from('customer_cart_items').upsert(
          bagItems.map(item => ({
            user_id: userId,
            product_id: item.productId,
            variant_id: item.variantId,
            product_name: item.name,
            variant_label: item.variantLabel,
            unit_price: item.unitPrice,
            quantity: item.quantity,
            image_url: item.imageUrl ?? null,
            updated_at: new Date().toISOString(),
          })),
          { onConflict: 'user_id,variant_id' },
        );
        if (error) { console.error('Account cart save failed:', error.message); return; }
      }
      const { data: stored, error: readError } = await client.from('customer_cart_items')
        .select('variant_id').eq('user_id', userId);
      if (readError || cancelled) {
        if (readError) console.error('Account cart reconciliation failed:', readError.message);
        return;
      }
      const currentIds = new Set(bagItems.map(item => item.variantId));
      for (const row of stored ?? []) {
        if (!currentIds.has(row.variant_id)) {
          const { error } = await client.from('customer_cart_items')
            .delete().eq('user_id', userId).eq('variant_id', row.variant_id);
          if (error) console.error('Account cart item removal failed:', error.message);
        }
      }
    };
    void persistAccountCart();
    return () => { cancelled = true; };
  }, [bagItems, cartLoadedFor, userId]);

  // Backfill thumbnails for cart entries saved before imageUrl was persisted.
  useEffect(() => {
    if (!Object.keys(productImageMap).length) return;
    setBagItems(current => current.map(item => !item.imageUrl && productImageMap[item.productId]
      ? { ...item, imageUrl: productImageMap[item.productId] }
      : item));
  }, [productImageMap]);

  // Dedicated management-only route; customer account and System Admin stay separate.
  if (managementRoute) return <ManagementWorkspacePortal />;\n  if (fulfillmentRoute) return <FulfillmentWorkspace />;

  const bagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);
  const addToBag = (addition: BagAddition) => { if (!userId) { setAccountOpen(true); window.location.hash = '/account'; return; } setBagItems((current) => {
    const existing = current.find((item) => item.variantId === addition.variantId);
    return existing
      ? current.map((item) => item.variantId === addition.variantId ? { ...item, imageUrl: addition.imageUrl ?? item.imageUrl, quantity: item.quantity + addition.quantity } : item)
      : [...current, addition];
  }); };
  const toggleWishlist = async () => {
    if (!supabase) return;
    if (!userId) { setAccountOpen(true); window.location.hash = '/account'; return; }
    const slug = new URLSearchParams(window.location.search).get('product');
    if (!slug) return;
    const { data: product, error: productError } = await supabase.from('products').select('id').eq('slug', slug).maybeSingle();
    if (productError || !product) { console.error('Wishlist product lookup failed:', productError?.message); return; }
    if (isWishlisted) {
      const { error } = await supabase.from('customer_wishlist').delete().eq('user_id', userId).eq('product_id', product.id);
      if (error) { console.error('Wishlist removal failed:', error.message); return; }
      setIsWishlisted(false);
    } else {
      const { error } = await supabase.from('customer_wishlist').insert({ user_id: userId, product_id: product.id });
      if (error) { console.error('Wishlist save failed:', error.message); return; }
      setIsWishlisted(true);
    }
  };
  const changeQuantity = (variantId:string, next:number) => setBagItems((current) => current.map((item) => item.variantId === variantId ? {...item,quantity:Math.max(1,Math.min(99,Math.floor(next)||1))} : item));
  const removeItem = (variantId:string) => setBagItems((current) => current.filter((item) => item.variantId !== variantId));
  const handleOrderPlaced = (variantIds:string[], orderNumber:string) => { const selected=new Set(variantIds); setBagItems(current=>current.filter(item=>!selected.has(item.variantId))); try { sessionStorage.removeItem('fhilar-checkout-items'); } catch { /* storage may be unavailable */ } setCheckoutItems([]); setAccountOpen(false); window.location.hash='/order-confirmation?order='+encodeURIComponent(orderNumber); };

  return (
    <div className={styles.siteShell}>
      {!managementRoute&&!checkoutOpen&&!(accountOpen&&!authenticated)&&<AnnouncementBar/>}
      {!(accountOpen&&!authenticated)&&<header className={`${styles.header} ${styles.marketingHeader} ${checkoutOpen ? styles.checkoutHeader : ""}`}>
        <a className={styles.brand} href="#/home" aria-label="FHILAR home" onClick={(event) => { event.preventDefault(); const url = new URL(window.location.href); url.searchParams.delete("product"); url.hash = "/home"; window.history.pushState({}, "", url); window.dispatchEvent(new PopStateEvent("popstate")); window.dispatchEvent(new HashChangeEvent("hashchange")); window.scrollTo({ top: 0, behavior: "auto" }); }}><img src={logo} alt="FHILAR" /></a>
        {!checkoutOpen&&<div className={styles.mobileHeaderControls}><button className={styles.mobileBagToggle} type="button" aria-label={`Shopping bag, ${bagCount} items`} onClick={()=>setCartDrawerOpen(true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 8h13l1.2 12h-15L5.5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>{bagCount>0&&<span className={styles.mobileBagCount}>{bagCount}</span>}</button><button className={styles.mobileMenuToggle} type="button" aria-label={mobileMenuOpen?"Close menu":"Open menu"} aria-expanded={mobileMenuOpen} onClick={()=>setMobileMenuOpen(open=>!open)}><svg viewBox="0 0 24 24" aria-hidden="true">{mobileMenuOpen?<path d="m6 6 12 12M18 6 6 18"/>:<path d="M3 6h18M3 12h18M3 18h18"/>}</svg></button></div>}
        {mobileMenuOpen&&<div className={styles.mobileNavBackdrop} role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setMobileMenuOpen(false);}}><nav className={styles.mobileNavPanel} aria-label="Mobile navigation" onMouseDown={event=>event.stopPropagation()}>
          <div className={styles.mobileNavDrawerHeader}><span>MENU</span><button type="button" aria-label="Close menu" onClick={()=>setMobileMenuOpen(false)}>×</button></div>
          <div className={styles.mobileNavPrimary}>
            <a href="#/home#explore" onClick={event=>{event.preventDefault();navigateExplore();}}>Explore</a>
            <a href="#/shop" onClick={event=>{event.preventDefault();navigateToRoute("/shop");}}>Collections</a>
            <a href="#/about" onClick={event=>{event.preventDefault();navigateToRoute("/about");}}>About</a>
          </div>
          <div className={styles.mobileNavSecondary}>
            
            {authenticated?<><button type="button" onClick={()=>{setMobileMenuOpen(false);window.location.hash="/account/orders";}}>Orders <span>→</span></button><button type="button" onClick={()=>{setMobileMenuOpen(false);window.location.hash="/account/addresses";}}>Addresses <span>→</span></button><button type="button" onClick={()=>{setMobileMenuOpen(false);window.location.hash="/account/wishlist";setAccountOpen(true);}}>Wishlist <span>→</span></button><button type="button" onClick={async()=>{setMobileMenuOpen(false);if(supabase)await supabase.auth.signOut();setAuthenticated(false);setUserId(null);window.location.hash="/home";}}>Sign out</button></>:<button type="button" onClick={()=>{setMobileMenuOpen(false);window.location.hash="/account";}}>Sign in / Create account <span>→</span></button>}
          </div>
        </nav></div>}
        {!checkoutOpen&&<nav className={styles.primaryNav} aria-label="Main navigation"><a href="#/home#explore" aria-current={marketingHome?'page':undefined} onClick={event=>{event.preventDefault();navigateExplore();}}>Explore</a><a href="#/shop" aria-current={window.location.hash.replace(/^#\/?/,'').split(/[/?]/)[0]==='shop'?'page':undefined} onClick={event=>{event.preventDefault();navigateToRoute("/shop");}}>Collections</a><a href="#/about" aria-current={isAboutLocation()?'page':undefined} onClick={event=>{event.preventDefault();navigateToRoute("/about");}}>About</a></nav>}
        <nav className={styles.headerActions} aria-label={accountOpen ? "Account actions" : checkoutOpen ? "Checkout actions" : "Store actions"}>
          {checkoutOpen ? null : <>
            {!checkoutOpen&&!orderDetailsOpen&&<div className={`${styles.headerSearch} ${shopSearchOpen?styles.headerSearchOpen:''}`}>{shopSearchOpen&&<input className={styles.headerSearchInput} type="search" value={shopSearchTerm} onChange={event=>setShopSearchTerm(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'){setShopSearchOpen(false);window.location.hash='/shop';}}} placeholder="Search products" aria-label="Search products"/>}<button className={styles.iconAction} type="button" aria-label={shopSearchOpen?'Close product search':'Search products'} title={shopSearchOpen?'Close search':'Search products'} onClick={()=>{setShopSearchOpen(open=>!open);if(shopSearchOpen)setShopSearchTerm('');}}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg></button></div>}
            <button className={styles.iconAction} type="button" onClick={() => { setCartDrawerOpen(true); }} aria-label={`Shopping bag, ${bagCount} items`} title="Shopping bag"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 8h13l1.2 12h-15L5.5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>{bagCount > 0 && <span className={styles.bagCount}>{bagCount}</span>}</button><button className={styles.iconAction} type="button" onClick={() => { window.location.hash = '/account/wishlist'; setAccountOpen(true); }} aria-label="Wishlist" title="Wishlist"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.7c0 5.1-8.8 11-8.8 11s-8.8-5.9-8.8-11A4.7 4.7 0 0 1 12 6.1a4.7 4.7 0 0 1 8.8 2.6Z"/></svg></button><button className={styles.accountHeaderAction} type="button" onClick={() => setAccountMenuOpen(true)} aria-label="Account" title="Account"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.25"/><path d="M5 20a7 7 0 0 1 14 0"/></svg><span>Account</span></button>
          </>}
        </nav>
      </header>}
      {accountMenuOpen&&<div className={styles.accountDrawerBackdrop} role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setAccountMenuOpen(false);}}><aside className={styles.accountDrawer} role="dialog" aria-modal="true" aria-label="Account drawer"><div className={styles.accountDrawerHeader}><span>{authenticated?"MY FHILAR":"WELCOME"}</span><button type="button" aria-label="Close account drawer" onClick={()=>setAccountMenuOpen(false)}>×</button></div>{authenticated?<><button type="button" onClick={()=>{setAccountMenuOpen(false);window.location.hash="/account/orders";}}>Orders <span>→</span></button><button type="button" onClick={()=>{setAccountMenuOpen(false);window.location.hash="/account/addresses";}}>Addresses <span>→</span></button><button type="button" onClick={()=>{setAccountMenuOpen(false);window.location.hash="/account/wishlist";setAccountOpen(true);}}>Wishlist <span>→</span></button><button type="button" onClick={async()=>{setAccountMenuOpen(false);if(supabase)await supabase.auth.signOut();setAuthenticated(false);setUserId(null);window.location.hash="/home";}}>Sign out</button></>:<button type="button" onClick={()=>{setAccountMenuOpen(false);window.location.hash="/account";}}>Sign in / Create account <span>→</span></button>}</aside></div>} 
      {accountOpen ? <><main className={`${styles.main} ${styles.accountMain}`} id="account"><AccountPanel onViewProduct={openWishlistProduct} onClose={() => { setAccountOpen(false); if (isAccountLocation()) window.location.hash = '/home'; }} /></main>{authenticated&&<SharedFooter />}</> : <>
      <main className={styles.main} id={orderDetailsOpen ? 'order-details' : checkoutOpen ? 'checkout' : 'home'}>{orderDetailsOpen ? (!authResolved ? <div className={styles.routeLoading} role="status"><p>Loading order…</p></div> : userId ? <OrderDetailsPage userId={userId} orderId={decodeURIComponent(window.location.hash.split('/')[2] || '')} /> : <div className={styles.routeLoading}><p>Please sign in to view this order.</p><button type="button" onClick={() => { window.location.hash='/account'; }}>Sign in</button></div>) : orderConfirmationOpen ? <OrderConfirmation /> : isAboutLocation() ? <AboutPage onShop={() => { window.location.hash='/shop'; }} />: marketingHome ? <MarketingHome onShop={() => { window.location.hash='/shop'; }} /> : <Catalog searchTerm={shopSearchTerm} onAddToBag={addToBag} onProductImagesLoaded={setProductImageMap} isAuthenticated={authenticated} onRequireAuth={() => { setAccountOpen(true); window.location.hash = '/account'; }} isWishlisted={isWishlisted} onToggleWishlist={toggleWishlist} />}</main>
      <SharedFooter />
      </>}
      {checkoutOpen&&<div className={styles.checkoutDrawerBackdrop} role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setCheckoutOpen(false);}}><aside className={styles.checkoutDrawer} role="dialog" aria-modal="true" aria-label="Checkout"><div className={styles.checkoutDrawerHeading}><h2>Checkout</h2><button type="button" className={styles.cartDrawerClose} aria-label="Close checkout" onClick={()=>setCheckoutOpen(false)}>×</button></div><Checkout drawer items={checkoutItems} subtotal={checkoutItems.reduce((sum,item)=>sum+item.unitPrice*item.quantity,0)} onChangeQuantity={changeQuantity} onRemoveItem={removeItem} onOrderPlaced={handleOrderPlaced}/></aside></div>}{cartDrawerOpen&&<div className={styles.cartDrawerBackdrop} role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setCartDrawerOpen(false);}}><aside className={styles.cartDrawer} role="dialog" aria-modal="true" aria-label="Shopping bag"><div className={styles.cartDrawerHeading}><h2>Your bag</h2><button type="button" className={styles.cartDrawerClose} aria-label="Close cart" onClick={()=>setCartDrawerOpen(false)}>×</button></div><CartPage drawer items={bagItems} onChangeQuantity={changeQuantity} onRemoveItem={removeItem} onContinueShopping={()=>{setCartDrawerOpen(false);window.location.hash='/shop';}} onCheckout={selectedItems=>{try{sessionStorage.setItem('fhilar-checkout-items',JSON.stringify(selectedItems));}catch(error){console.error('Could not persist checkout selection:',error);}setCheckoutItems(selectedItems);setCartDrawerOpen(false);setCheckoutOpen(true);}}/></aside></div>}

    </div>
  );
}
