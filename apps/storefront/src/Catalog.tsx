import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from './lib/supabase';
import styles from './Catalog.module.css';

type Product = { id: string; slug: string; name: string; description: string | null; featured: boolean; metadata: Record<string, unknown> | null; created_at?:string };
type Variant = { id: string; product_id: string; name: string; sku: string | null; size: string | null; color: string | null; price: number; compare_at_price: number | null; inventory_quantity: number; is_active: boolean };
type Collection = { id: string; slug: string; name: string };
type ProductCollection = { product_id: string; collection_id: string };
type CatalogItem = Product & { variants: Variant[]; collectionNames: string[] };
export type BagAddition = { productId: string; variantId: string; name: string; variantLabel: string; unitPrice: number; quantity: number; imageUrl?: string };
type Props = { searchTerm:string; onAddToBag: (addition: BagAddition) => void; onProductImagesLoaded: (images: Record<string, string>) => void; isAuthenticated: boolean; onRequireAuth: () => void; isWishlisted: boolean; onToggleWishlist: () => void };

const money = (value: number) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 2 }).format(value);

export function Catalog({ searchTerm, onAddToBag, onProductImagesLoaded, isAuthenticated, onRequireAuth, isWishlisted, onToggleWishlist }: Props) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [error, setError] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<CatalogItem | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [galleryIndex, setGalleryIndex] = useState(0);
  const galleryTouchStartX = useRef<number | null>(null);
  const [actionFeedback, setActionFeedback] = useState('');
  useEffect(() => { if (!actionFeedback) return; const timeout = window.setTimeout(() => setActionFeedback(''), 5000); return () => window.clearTimeout(timeout); }, [actionFeedback]);
  const [heroSettings,setHeroSettings]=useState<{hero_image_url:string}|null>(null);

  useEffect(() => {
    let cancelled = false;
    if(supabase) supabase.from('storefront_settings').select('hero_image_url').eq('id','main').maybeSingle().then(({data})=>{if(!cancelled&&data)setHeroSettings({hero_image_url:data.hero_image_url||''});});
    async function loadCatalog() {
      if (!supabase) { setLoading(false); return; }
      setLoading(true);
      const [productsResult, variantsResult, collectionsResult, linksResult] = await Promise.all([
        supabase.from('products').select('id,slug,name,description,featured,metadata,created_at').eq('status', 'active').order('created_at', { ascending: false }),
        supabase.from('product_variants').select('id,product_id,name,sku,size,color,price,compare_at_price,inventory_quantity,is_active').eq('is_active', true),
        supabase.from('collections').select('id,slug,name').eq('status', 'active').order('sort_order'),
        supabase.from('product_collections').select('product_id,collection_id'),
      ]);
      const failure = productsResult.error || variantsResult.error || collectionsResult.error || linksResult.error;
      if (failure) {
        if (!cancelled) { setError('We couldn’t load the catalog just now. Please try again shortly.'); setLoading(false); }
        return;
      }
      const variants = (variantsResult.data ?? []) as Variant[];
      const collections = (collectionsResult.data ?? []) as Collection[];
      const links = (linksResult.data ?? []) as ProductCollection[];
      const collectionMap = new Map(collections.map((collection) => [collection.id, collection.name]));
      const catalog = ((productsResult.data ?? []) as Product[]).map((product) => ({
        ...product,
        variants: variants.filter((variant) => variant.product_id === product.id),
        collectionNames: Array.from(new Set([...links.filter((link) => link.product_id === product.id).map((link) => collectionMap.get(link.collection_id)).filter((name): name is string => Boolean(name)), ...(typeof product.metadata?.category === 'string' && product.metadata.category.trim() ? [product.metadata.category.trim()] : [])])),
      })).filter((product) => product.variants.length > 0);
      if (!cancelled) {
        const imageMap: Record<string, string> = {};
        catalog.forEach(product => {
          const metadata = product.metadata ?? {};
          const images = Array.isArray(metadata.images) ? metadata.images.filter((value): value is string => typeof value === 'string' && Boolean(value)) : [];
          if (typeof metadata.image_url === 'string' && metadata.image_url && !images.includes(metadata.image_url)) images.unshift(metadata.image_url);
          if (images[0]) imageMap[product.id] = images[0];
        });
        setItems(catalog);
        onProductImagesLoaded(imageMap);
        setError(null);
        setLoading(false);
      }
    }
    void loadCatalog();

    // Keep storefront inventory synchronized with management workspace updates.
    const stockChannel = supabase?.channel('storefront-live-inventory')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'product_variants' }, async () => {
        if (cancelled || !supabase) return;
        const { data, error } = await supabase.from('product_variants')
          .select('id,product_id,name,sku,size,color,price,compare_at_price,inventory_quantity,is_active')
          .eq('is_active', true);
        if (error || cancelled || !data) return;
        const liveVariants = data as Variant[];
        const applyLiveStock = (product: CatalogItem): CatalogItem => ({
          ...product,
          variants: liveVariants.filter(variant => variant.product_id === product.id),
        });
        setItems(previous => previous.map(applyLiveStock).filter(product => product.variants.length > 0));
        setSelectedProduct(previous => previous ? applyLiveStock(previous) : null);
      })
      .subscribe();

    return () => {
      cancelled = true;
      if (stockChannel) void supabase?.removeChannel(stockChannel);
    };
  }, []);

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const categoryMenuRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!categoryMenuOpen) return; const onPointerDown = (event: PointerEvent) => { if (categoryMenuRef.current && !categoryMenuRef.current.contains(event.target as Node)) setCategoryMenuOpen(false); }; const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setCategoryMenuOpen(false); }; document.addEventListener('pointerdown', onPointerDown); document.addEventListener('keydown', onKeyDown); return () => { document.removeEventListener('pointerdown', onPointerDown); document.removeEventListener('keydown', onKeyDown); }; }, [categoryMenuOpen]);
  const [catalogSearch, setCatalogSearch] = useState('');
  const categories = useMemo(() => ['All', ...Array.from(new Set(items.flatMap(product => product.collectionNames))).sort((a,b)=>a.localeCompare(b))], [items]);
  const normalizedSearch = (catalogSearch.trim() || searchTerm.trim()).toLocaleLowerCase();
  const searchActive = normalizedSearch.length > 0;
  const filteredItems = useMemo(() => items.filter(product => {
    const matchesSearch = !normalizedSearch || product.name.toLocaleLowerCase().includes(normalizedSearch) || (product.description ?? '').toLocaleLowerCase().includes(normalizedSearch) || product.collectionNames.some(name => name.toLocaleLowerCase().includes(normalizedSearch)) || product.variants.some(variant => [variant.name, variant.color, variant.size, variant.sku].some(value => (value ?? '').toLocaleLowerCase().includes(normalizedSearch)));
    const matchesCategory = selectedCategory === 'All' || product.collectionNames.includes(selectedCategory);
    return matchesSearch && matchesCategory;
  }), [items, normalizedSearch, selectedCategory]);

  const newArrivals=items.filter(product=>product.metadata?.new_arrival===true).slice(0,8); const featuredItems=items.filter(product=>product.featured).slice(0,8);
  const activeVariant = useMemo(() => selectedProduct?.variants.find((variant) => variant.id === selectedVariantId) ?? null, [selectedProduct, selectedVariantId]);
  const optionColors = selectedProduct ? Array.from(new Set(selectedProduct.variants.map(v=>v.color?.trim()).filter((v):v is string=>Boolean(v)))) : [];
  const optionSizes = selectedProduct ? Array.from(new Set(selectedProduct.variants.map(v=>v.size?.trim()).filter((v):v is string=>Boolean(v)))) : [];
  const chooseVariant = (color?:string,size?:string) => {
    if(!selectedProduct)return;
    const matches=(v:Variant)=>(color===undefined||v.color?.trim()===color)&&(size===undefined||v.size?.trim()===size);
    const match=selectedProduct.variants.find(v=>matches(v)&&v.inventory_quantity>0)
      ??(color!==undefined?selectedProduct.variants.find(v=>v.color?.trim()===color&&v.inventory_quantity>0):undefined)
      ??selectedProduct.variants.find(matches);
    if(match)setSelectedVariantId(match.id);
  };
  const openProduct = (product: CatalogItem) => {
    const url = new URL(window.location.href);
    url.searchParams.set('product', product.slug);
    window.history.pushState({ productSlug: product.slug }, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
    setSelectedProduct(product);
    setGalleryIndex(0);
    setSelectedVariantId(product.variants.find((variant) => variant.inventory_quantity > 0)?.id ?? product.variants[0]?.id ?? '');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  useEffect(() => {
    if (!items.length) return;
    const syncProductRoute = () => {
      const slug = new URLSearchParams(window.location.search).get('product');
      const product = items.find(item => item.slug === slug) ?? null;
      setSelectedProduct(product);
      if (product) {
        setGalleryIndex(0);
        setSelectedVariantId(product.variants.find(variant => variant.inventory_quantity > 0)?.id ?? product.variants[0]?.id ?? '');
      }
    };
    syncProductRoute();
    window.addEventListener('popstate', syncProductRoute);
    return () => window.removeEventListener('popstate', syncProductRoute);
  }, [items]);
  const productImages = (product: CatalogItem):string[] => {const metadata=product.metadata??{};const urls=Array.isArray(metadata.images)?metadata.images.filter((x):x is string=>typeof x==='string'):[];if(typeof metadata.image_url==='string'&&!urls.includes(metadata.image_url))urls.unshift(metadata.image_url);return urls;};
  const categorySpotlights = categories.filter(category => category !== 'All').map(category => ({
    category,
    product: items.find(product => product.collectionNames.includes(category) && productImages(product).length),
  })).filter((entry): entry is {category:string;product:CatalogItem} => Boolean(entry.product))
    .sort((a,b) => {
      const priority = (name:string) => /tops?/i.test(name) ? 0 : /bottoms?/i.test(name) ? 1 : 2;
      return priority(a.category)-priority(b.category);
    }).slice(0,2);
  const fallbackCampaignProduct=items.find(p=>p.featured&&productImages(p).length)||items.find(p=>productImages(p).length);
  const campaignImage=heroSettings?.hero_image_url||(fallbackCampaignProduct?productImages(fallbackCampaignProduct)[0]:'');


  // A direct product URL is resolved only after the catalog query completes.
  // Keep the home campaign from flashing during that route hydration window.
  const requestedProductSlug = new URLSearchParams(window.location.search).get('product');
  if (requestedProductSlug && !selectedProduct) {
    return <section className={styles.catalog} id="shop" aria-busy={loading || items.length === 0}>
      <div className={styles.productRouteLoading} role="status" aria-live="polite">
        {loading || items.length === 0 ? 'Loading product…' : 'Product not found.'}
      </div>
    </section>;
  }

  return <section className={styles.catalog} id="shop" aria-labelledby={selectedProduct ? "product-page-title" : "catalog-title"}>
    {selectedProduct ? <article className={styles.productPage}>
      <div className={styles.productPageLayout}>
        <div className={styles.productPageGallery}>
          <div className={styles.productPageMainImage} onTouchStart={event => { galleryTouchStartX.current = event.touches[0]?.clientX ?? null; }} onTouchEnd={event => { const start = galleryTouchStartX.current; galleryTouchStartX.current = null; if (start === null || productImages(selectedProduct).length < 2) return; const delta = event.changedTouches[0].clientX - start; if (Math.abs(delta) < 45) return; setGalleryIndex(index => (index + (delta < 0 ? 1 : -1) + productImages(selectedProduct).length) % productImages(selectedProduct).length); }}>
            {productImages(selectedProduct).length ? <img src={productImages(selectedProduct)[galleryIndex]} alt={selectedProduct.name + " photo " + (galleryIndex + 1)} /> : <span aria-hidden="true" />}
          </div>
          {productImages(selectedProduct).length > 1 && <div className={styles.productPageThumbs}>{productImages(selectedProduct).map((src,index)=><button type="button" key={src+index} aria-label={"Show image "+(index+1)} aria-pressed={galleryIndex===index} onClick={()=>setGalleryIndex(index)}><img src={src} alt="" /></button>)}</div>}
        </div>
        <div className={styles.productPageInfo}>
          {selectedProduct.collectionNames[0] && <p className={styles.category}>{selectedProduct.collectionNames[0]}</p>}
          <h1 id="product-page-title">{selectedProduct.name}</h1>
          <p className={styles.productPagePrice}>{activeVariant ? money(Number(activeVariant.price)) : money(Math.min(...selectedProduct.variants.map(v=>Number(v.price))))}</p>
          {optionColors.length>0 && <div className={styles.productOptionGroup}><div className={styles.productOptionHeading}>Color: <span>{activeVariant?.color||"Choose color"}</span></div><div className={styles.productColorChoices}>{optionColors.map(color=>{const variants=selectedProduct.variants.filter(v=>v.color?.trim()===color);const unavailable=variants.every(v=>v.inventory_quantity<=0);const n=color.toLowerCase();const swatch=n.includes("pink")?"#e8a5c4":n.includes("blue")||n.includes("navy")?"#627b9b":n.includes("green")?"#87956f":n.includes("red")||n.includes("maroon")?"#8d4546":n.includes("brown")||n.includes("chocolate")?"#725044":n.includes("black")?"#292929":n.includes("white")||n.includes("ivory")?"#f4f0e8":n.includes("gray")||n.includes("grey")?"#a5a5a5":n.includes("orange")?"#d98239":n.includes("yellow")?"#d7c34f":"#d8cfc3";return <button type="button" key={color} className={styles.productColorChoice} aria-pressed={activeVariant?.color?.trim()===color} disabled={unavailable} onClick={()=>chooseVariant(color,activeVariant?.size?.trim()||undefined)} title={color}><span className={styles.productColorSwatch} style={{backgroundColor:swatch}} aria-hidden="true"/><span className={styles.productColorName}>{color}</span>{unavailable&&<small>Sold out</small>}</button>})}</div></div>}
          {optionSizes.length>0 && <div className={styles.productOptionGroup}><div className={styles.productOptionHeading}>Size: <span>{activeVariant?.size||"Choose size"}</span></div><div className={styles.productSizeChoices}>{optionSizes.map(size=>{const variants=selectedProduct.variants.filter(v=>(!activeVariant?.color||v.color?.trim()===activeVariant.color.trim())&&v.size?.trim()===size);const unavailable=variants.length===0||variants.every(v=>v.inventory_quantity<=0);return <button type="button" key={size} className={styles.productSizeChoice} aria-pressed={activeVariant?.size?.trim()===size} disabled={unavailable} onClick={()=>chooseVariant(activeVariant?.color?.trim()||undefined,size)}>{size}</button>})}</div></div>}
          {optionColors.length===0&&optionSizes.length===0&&<div className={styles.productOptionGroup}><div className={styles.productOptionHeading}>Select option</div><div className={styles.productSizeChoices}>{selectedProduct.variants.map(v=><button type="button" key={v.id} className={styles.productSizeChoice} aria-pressed={selectedVariantId===v.id} disabled={v.inventory_quantity<=0} onClick={()=>setSelectedVariantId(v.id)}>{v.name||"Standard"}</button>)}</div></div>}
          <p className={styles.productPageAvailability}>{activeVariant && activeVariant.inventory_quantity>0 ? (activeVariant.inventory_quantity<=5?(`Only ${activeVariant.inventory_quantity} left`):(`${activeVariant.inventory_quantity} in stock`)) : "Sold out"}</p>
          <div className={styles.productPagePurchaseActions}><button type="button" className={styles.productPageWishlistButton} aria-pressed={isWishlisted} aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"} title={isWishlisted ? "Remove from wishlist" : "Add to wishlist"} onClick={()=>{if(!isAuthenticated){onRequireAuth();return;}onToggleWishlist();setActionFeedback(isWishlisted?selectedProduct.name+" removed from wishlist.":selectedProduct.name+" added to wishlist.");}}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.8a5.2 5.2 0 0 0-7.4 0L12 6.2l-1.4-1.4a5.2 5.2 0 0 0-7.4 7.4L12 21l8.8-8.8a5.2 5.2 0 0 0 0-7.4Z"/></svg></button><button type="button" className={styles.productPageAddButton + " " + styles.productPageAddButtonInActions} disabled={!activeVariant || activeVariant.inventory_quantity<=0} onClick={()=>{if(!activeVariant)return;if(!isAuthenticated){onRequireAuth();return;}onAddToBag({productId:selectedProduct.id,variantId:activeVariant.id,name:selectedProduct.name,variantLabel:[activeVariant.color,activeVariant.size,activeVariant.name].filter(Boolean).join(" · ")||"Standard",unitPrice:Number(activeVariant.price),quantity:1,imageUrl:productImages(selectedProduct)[0]});setActionFeedback(selectedProduct.name+" added to cart.");}}>Add to cart</button></div>
          {selectedProduct.description && <section className={styles.productDescriptionSection} aria-labelledby="product-description-heading"><h2 id="product-description-heading">Description</h2><p className={styles.productPageDescription}>{selectedProduct.description}</p></section>}
          {actionFeedback && createPortal(<div className={styles.actionToast} role="status" aria-live="polite">{actionFeedback}</div>, document.body)}
        </div>
      </div>
    </article> : <>
    {!searchActive&&<section className={styles.editorialHero + (!campaignImage ? " " + styles.editorialHeroTextOnly : "")} id="campaign" aria-labelledby="catalog-title">
      <div className={styles.heroCopy}><p className={styles.eyebrow}>FHILAR</p><h1 id="catalog-title">Elevated everyday basics,<em>made for you</em></h1></div>
      {campaignImage&&<div className={styles.heroVisual}><div className={styles.heroImageFrame} style={{width:"100%",maxWidth:760,minWidth:0,marginLeft:"auto",boxSizing:"border-box",overflow:"hidden",background:"#f1e8da"}}><img src={campaignImage} alt="FHILAR collection campaign" style={{display:"block",width:"100%",height:"100%",minHeight:0,objectFit:"cover",objectPosition:"center",borderRadius:0}} /></div></div>}
    </section>}

    {!searchActive&&<div className={styles.shopDiscovery} id="shop-products">
    {!searchActive&&categorySpotlights.length>0&&<section className={styles.categoryEditorial} aria-labelledby="category-editorial-title">
      <header className={styles.categoryEditorialHeading}><p className={styles.eyebrow}>THE FHILAR EDIT</p><h2 id="category-editorial-title">Find your <em>everyday</em></h2><p>Pieces made to move with your day.</p></header>
      <div className={styles.categoryEditorialGrid}>{categorySpotlights.map(({category,product},index)=><button type="button" className={styles.categoryEditorialCard} key={category} onClick={()=>{setSelectedCategory(category);document.getElementById('product-grid')?.scrollIntoView({behavior:'smooth',block:'start'});}}>
        <span className={styles.categoryEditorialImage}>{productImages(product)[0]?<img src={productImages(product)[0]} alt="" loading="lazy"/>:null}<span className={styles.categoryEditorialNumber}>0{index+1}</span></span>
        <span className={styles.categoryEditorialLabel}><strong>{category}</strong><span>Explore collection <span aria-hidden="true">↗</span></span></span>
      </button>)}</div>
    </section>}
    {items.length > 0 && <div className={styles.shopFilters} aria-label="Search and filter products"><label className={styles.catalogSearch}><span className={styles.catalogSearchIcon} aria-hidden="true">⌕</span><input type="search" value={catalogSearch} onChange={event=>setCatalogSearch(event.target.value)} placeholder="Search products" aria-label="Search products in catalog"/></label><div className={styles.categoryDropdown} ref={categoryMenuRef}><button type="button" className={styles.categoryDropdownTrigger} aria-haspopup="listbox" aria-expanded={categoryMenuOpen} onClick={()=>setCategoryMenuOpen(open=>!open)}><span>{selectedCategory}</span><svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2 4 4 4 4-4"/></svg></button>{categoryMenuOpen&&<div className={styles.categoryDropdownMenu} role="listbox" aria-label="Product categories">{categories.map(category=><button type="button" role="option" aria-selected={selectedCategory===category} className={selectedCategory===category?styles.categoryDropdownOptionActive:styles.categoryDropdownOption} key={category} onClick={()=>{setSelectedCategory(category);setCategoryMenuOpen(false);}}>{category}{selectedCategory===category&&<span aria-hidden="true">✓</span>}</button>)}</div>}</div></div>}
    {actionFeedback&&createPortal(<div className={styles.actionToast} role="status" aria-live="polite">{actionFeedback}</div>,document.body)}
    {!searchActive&&(newArrivals.length>0||featuredItems.length>0)&&<div className={styles.homeShowcases}>{newArrivals.length>0&&<section className={styles.showcase} id="new-arrivals"><header><p className={styles.eyebrow}>JUST IN</p><h2>New Arrivals</h2></header><div className={styles.showcaseGrid}>{newArrivals.map(product=><button type="button" className={styles.showcaseCard} key={'new-'+product.id} onClick={()=>openProduct(product)}><span className={styles.showcaseImage}>{productImages(product)[0]?<img src={productImages(product)[0]} alt={product.name}/>:null}</span><strong>{product.name}</strong><span>{money(Math.min(...product.variants.map(v=>Number(v.price))))}</span></button>)}</div></section>}{featuredItems.length>0&&<section className={styles.showcase} id="best-sellers"><header><p className={styles.eyebrow}>FHILAR PICKS</p><h2>Best Sellers</h2></header><div className={styles.showcaseGrid}>{featuredItems.map(product=><button type="button" className={styles.showcaseCard} key={'featured-'+product.id} onClick={()=>openProduct(product)}><span className={styles.showcaseImage}>{productImages(product)[0]?<img src={productImages(product)[0]} alt={product.name}/>:null}</span><strong>{product.name}</strong><span>{money(Math.min(...product.variants.map(v=>Number(v.price))))}</span></button>)}</div></section>}</div>}
    {searchActive&&<div className={styles.searchResultsHeading}><p className={styles.eyebrow}>SEARCH</p><h2>Results for “{searchTerm.trim()}”</h2><span>{filteredItems.length} {filteredItems.length===1?"product":"products"} found</span></div>}{!loading&&!error&&items.length>0&&filteredItems.length===0&&<p className={styles.notice}>{searchActive?`No products found for “${searchTerm.trim()}”. Try another search.`:"No products match your category."}</p>}
    {filteredItems.length > 0 && <div className={styles.grid} id="product-grid">{filteredItems.map((product) => {
      const prices = product.variants.map((variant) => Number(variant.price)).filter(Number.isFinite);
      const low = Math.min(...prices); const high = Math.max(...prices);
      const image = productImages(product)[0];
      const available = product.variants.reduce((sum, variant) => sum + Math.max(0, variant.inventory_quantity), 0);
      return <article className={styles.cardContainer} key={product.id}>
        <div className={styles.card}>
          <button className={styles.cardImageButton} type="button" onClick={() => openProduct(product)} aria-label={'View ' + product.name}>
            <div className={styles.image}>{image ? <img src={image} alt={product.name} loading="lazy" /> : <span aria-hidden="true" />}{available === 0 && <b className={styles.soldOut}>Sold out</b>}</div>
          </button>
          <div className={styles.details}>{product.collectionNames[0] && <p className={styles.category}>{product.collectionNames[0]}</p>}<button className={styles.productTitleButton} type="button" onClick={() => openProduct(product)}><h3>{product.name}</h3></button><p className={styles.price}>{low === high ? money(low) : money(low) + ' – ' + money(high)}</p>
            
          </div>
        </div>
      </article>;
    })}</div>}
    </div>}
    </>}
  </section>;
}
