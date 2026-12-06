import { useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';
import styles from './Catalog.module.css';

type Product = { id: string; slug: string; name: string; description: string | null; featured: boolean; metadata: Record<string, unknown> | null; created_at?:string };
type Variant = { id: string; product_id: string; name: string; sku: string | null; size: string | null; color: string | null; price: number; compare_at_price: number | null; inventory_quantity: number; is_active: boolean };
type Collection = { id: string; slug: string; name: string };
type ProductCollection = { product_id: string; collection_id: string };
type CatalogItem = Product & { variants: Variant[]; collectionNames: string[] };
export type BagAddition = { productId: string; variantId: string; name: string; variantLabel: string; unitPrice: number; quantity: number };
type Props = { onAddToBag: (addition: BagAddition) => void; isAuthenticated: boolean; onRequireAuth: () => void };

const money = (value: number) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 2 }).format(value);

export function Catalog({ onAddToBag, isAuthenticated, onRequireAuth }: Props) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [error, setError] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<CatalogItem | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [actionFeedback, setActionFeedback] = useState('');
  const [heroSettings,setHeroSettings]=useState<{hero_eyebrow:string;hero_title:string;hero_accent:string;hero_description:string;hero_image_url:string;hero_primary_label:string;hero_primary_href:string;hero_secondary_label:string;hero_secondary_href:string}|null>(null);

  useEffect(() => {
    let cancelled = false;
    if(supabase) supabase.from('storefront_settings').select('hero_eyebrow,hero_title,hero_accent,hero_description,hero_image_url,hero_primary_label,hero_primary_href,hero_secondary_label,hero_secondary_href').eq('id','main').maybeSingle().then(({data})=>{if(!cancelled&&data)setHeroSettings(data as NonNullable<typeof heroSettings>);});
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
        collectionNames: links.filter((link) => link.product_id === product.id).map((link) => collectionMap.get(link.collection_id)).filter((name): name is string => Boolean(name)),
      })).filter((product) => product.variants.length > 0);
      if (!cancelled) { setItems(catalog); setError(null); setLoading(false); }
    }
    void loadCatalog();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadWishlist() {
      if (!supabase || !isAuthenticated) { setWishlistIds([]); return; }
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) { setWishlistIds([]); return; }
      const { data, error } = await supabase.from('customer_wishlist').select('product_id').eq('user_id', session.user.id);
      if (cancelled) return;
      if (error) return;
      setWishlistIds((data ?? []).map((row: { product_id: string }) => row.product_id));
    }
    void loadWishlist();
    return () => { cancelled = true; };
  }, [isAuthenticated]);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All categories');
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const categories = useMemo(() => ['All categories', ...Array.from(new Set(items.flatMap(product => product.collectionNames))).sort((a,b)=>a.localeCompare(b))], [items]);
  const filteredItems = useMemo(() => items.filter(product => {
    const term = searchTerm.trim().toLocaleLowerCase();
    const matchesSearch = !term || product.name.toLocaleLowerCase().includes(term) || (product.description ?? '').toLocaleLowerCase().includes(term) || product.collectionNames.some(name => name.toLocaleLowerCase().includes(term));
    const matchesCategory = selectedCategory === 'All categories' || product.collectionNames.includes(selectedCategory);
    return matchesSearch && matchesCategory;
  }), [items, searchTerm, selectedCategory]);

  const newArrivals=items.filter(product=>product.metadata?.new_arrival===true).slice(0,8); const featuredItems=items.filter(product=>product.featured).slice(0,8);
  const activeVariant = useMemo(() => selectedProduct?.variants.find((variant) => variant.id === selectedVariantId) ?? null, [selectedProduct, selectedVariantId]);
  const openProduct = (product: CatalogItem) => {
    setSelectedProduct(product);
    setGalleryIndex(0);
    setSelectedVariantId(product.variants.find((variant) => variant.inventory_quantity > 0)?.id ?? product.variants[0]?.id ?? '');
  };
  const closeProduct = () => { setSelectedProduct(null); };
  const shareProduct = async (product: CatalogItem) => { const url = new URL(window.location.href); url.searchParams.set('product', product.slug); const data = {title:product.name,text:'Check out '+product.name+' at FHILAR Apparel',url:url.toString()}; try { if(navigator.share) await navigator.share(data); else if(navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url.toString()); setActionFeedback('Product link copied to clipboard.'); } else window.prompt('Copy product link:',url.toString()); } catch(error) { if(error instanceof Error && error.name!=='AbortError') setActionFeedback('Could not share this product link.'); } };
  useEffect(()=>{ if(!items.length)return; const slug=new URLSearchParams(window.location.search).get('product'); const product=items.find(item=>item.slug===slug); if(product)openProduct(product); },[items]);
  const productImages = (product: CatalogItem):string[] => {const metadata=product.metadata??{};const urls=Array.isArray(metadata.images)?metadata.images.filter((x):x is string=>typeof x==='string'):[];if(typeof metadata.image_url==='string'&&!urls.includes(metadata.image_url))urls.unshift(metadata.image_url);return urls;};

  return <section className={styles.catalog} id="shop" aria-labelledby="catalog-title">
    <section className={styles.editorialHero} aria-labelledby="catalog-title">
      <div className={styles.heroCopy}><p className={styles.eyebrow}>{heroSettings?.hero_eyebrow||'FHILAR APPAREL'}</p><h1 id="catalog-title">{heroSettings?.hero_title||'Elevated everyday basics,'}<em>{heroSettings?.hero_accent||'made for you'}</em></h1><p className={styles.heroDescription}>{heroSettings?.hero_description||'Everyday essentials, thoughtfully selected for your wardrobe.'}</p></div>
      <div className={styles.heroVisual}>{(()=>{const fallbackProduct=items.find(p=>p.featured&&productImages(p).length)||items.find(p=>productImages(p).length);const image=heroSettings?.hero_image_url|| (fallbackProduct?productImages(fallbackProduct)[0]:'');return image?<img src={image} alt="FHILAR collection campaign" />:<div className={styles.heroImagePlaceholder}>Set a campaign image in Management Workspace</div>;})()}</div>
    </section>
    <div className={styles.shopDiscovery} id="shop-products">
    {items.length > 0 && <div className={styles.shopFilters} role="search" aria-label="Search and filter products"><label className={styles.shopSearch}><span className={styles.srOnly}>Search products</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg><input type="search" value={searchTerm} onChange={event=>setSearchTerm(event.target.value)} placeholder="Search products…" /></label><div className={styles.categoryFilterWrap}><button type="button" className={styles.categoryFilterButton} aria-label="Filter categories" aria-expanded={categoryMenuOpen} onClick={()=>setCategoryMenuOpen(open=>!open)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/><circle cx="8" cy="7" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="12" cy="17" r="2"/></svg></button>{categoryMenuOpen&&<div className={styles.categoryMenu} role="menu" aria-label="Product categories">{categories.map(category=><button type="button" role="menuitem" className={selectedCategory===category?styles.categorySelected:''} key={category} onClick={()=>{setSelectedCategory(category);setCategoryMenuOpen(false);}}>{category}</button>)}</div>}</div></div>}</div>
    {actionFeedback&&<p className={styles.notice} role="status">{actionFeedback}</p>}
    {(newArrivals.length>0||featuredItems.length>0)&&<div className={styles.homeShowcases}>{newArrivals.length>0&&<section className={styles.showcase}><header><p className={styles.eyebrow}>JUST IN</p><h2>New Arrivals</h2></header><div className={styles.showcaseGrid}>{newArrivals.map(product=><button type="button" className={styles.showcaseCard} key={'new-'+product.id} onClick={()=>openProduct(product)}><span className={styles.showcaseImage}>{productImages(product)[0]?<img src={productImages(product)[0]} alt={product.name}/>:null}</span><strong>{product.name}</strong><span>{money(Math.min(...product.variants.map(v=>Number(v.price))))}</span></button>)}</div></section>}{featuredItems.length>0&&<section className={styles.showcase}><header><p className={styles.eyebrow}>FHILAR PICKS</p><h2>Featured Products</h2></header><div className={styles.showcaseGrid}>{featuredItems.map(product=><button type="button" className={styles.showcaseCard} key={'featured-'+product.id} onClick={()=>openProduct(product)}><span className={styles.showcaseImage}>{productImages(product)[0]?<img src={productImages(product)[0]} alt={product.name}/>:null}</span><strong>{product.name}</strong><span>{money(Math.min(...product.variants.map(v=>Number(v.price))))}</span></button>)}</div></section>}</div>}
    {!loading&&!error&&items.length>0&&filteredItems.length===0&&<p className={styles.notice}>No products match your search or category.</p>}
    {filteredItems.length > 0 && <div className={styles.grid}>{filteredItems.map((product) => {
      const prices = product.variants.map((variant) => Number(variant.price)).filter(Number.isFinite);
      const low = Math.min(...prices); const high = Math.max(...prices); const onSale = product.variants.some(variant => variant.compare_at_price != null && Number(variant.compare_at_price) > Number(variant.price));
      const image = productImages(product)[0];
      const available = product.variants.reduce((sum, variant) => sum + Math.max(0, variant.inventory_quantity), 0);
      const cardVariant = product.variants.find((variant) => variant.inventory_quantity > 0) ?? product.variants[0];
      return <article className={styles.cardContainer} key={product.id}>
        <div className={styles.card}>
          <button className={styles.cardImageButton} type="button" onClick={() => openProduct(product)} aria-label={'View ' + product.name}>
            <div className={styles.image}>{image ? <img src={image} alt={product.name} loading="lazy" /> : <span aria-hidden="true" />}{available === 0 && <b className={styles.soldOut}>Sold out</b>}</div>
          </button>
          <div className={styles.details}>{product.collectionNames[0] && <p className={styles.category}>{product.collectionNames[0]}</p>}<button className={styles.productTitleButton} type="button" onClick={() => openProduct(product)}><h3>{product.name}</h3></button><p className={styles.price}>{low === high ? money(low) : money(low) + ' – ' + money(high)}{onSale&&<span className={styles.saleTag}> Sale</span>}</p><p className={styles.stock}>{available > 0 ? 'Available' : 'Currently unavailable'}</p>
            <div className={styles.cardActions}><button type="button" className={styles.cardWishlistButton} aria-label={wishlistIds.includes(product.id)?'Remove from wishlist':'Add to wishlist'} title={wishlistIds.includes(product.id)?'Remove from wishlist':'Add to wishlist'} aria-pressed={wishlistIds.includes(product.id)} onClick={async()=>{if(!isAuthenticated){onRequireAuth();return;}if(!supabase)return;const {data:{session}}=await supabase.auth.getSession();if(!session?.user){onRequireAuth();return;}const saved=wishlistIds.includes(product.id);const result=saved?await supabase.from('customer_wishlist').delete().eq('user_id',session.user.id).eq('product_id',product.id):await supabase.from('customer_wishlist').insert({user_id:session.user.id,product_id:product.id});if(result.error){setActionFeedback('Could not update wishlist. Please try again.');return;}setWishlistIds(current=>saved?current.filter(id=>id!==product.id):[...current,product.id]);setActionFeedback(saved?'Removed from wishlist.':'Added to wishlist.');}}><svg className={styles.actionIcon} viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.7c0 4.2-8.8 10-8.8 10s-8.8-5.8-8.8-10a4.6 4.6 0 0 1 8.8-1.8 4.6 4.6 0 0 1 8.8 1.8Z"/></svg></button><button type="button" className={styles.cardAddButton} aria-label="Add to cart" title="Add to cart" disabled={!cardVariant || cardVariant.inventory_quantity<=0} onClick={()=>{if(!isAuthenticated){onRequireAuth();return;}if(!cardVariant)return;onAddToBag({productId:product.id,variantId:cardVariant.id,name:product.name,variantLabel:[cardVariant.size,cardVariant.color,cardVariant.name].filter(Boolean).join(' · '),unitPrice:Number(cardVariant.price),quantity:1});setActionFeedback(product.name+' added to bag');}}><svg className={styles.actionIcon} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span className={styles.actionLabel}>Add to cart</span></button></div>
          </div>
        </div>
      </article>;
    })}</div>}
    {selectedProduct && <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeProduct(); }}>
      <section className={styles.productDialog} role="dialog" aria-modal="true" aria-labelledby="product-dialog-title">
        <button type="button" className={styles.dialogClose} onClick={closeProduct} aria-label="Close product details">×</button>
        <div className={styles.dialogGrid}>
          <div className={styles.dialogImage} onTouchStart={(event)=>setTouchStartX(event.touches[0].clientX)} onTouchEnd={(event)=>{if(touchStartX===null)return;const delta=event.changedTouches[0].clientX-touchStartX;if(Math.abs(delta)>40)setGalleryIndex(index=>Math.max(0,Math.min(productImages(selectedProduct).length-1,index+(delta<0?1:-1))));setTouchStartX(null);}}>{productImages(selectedProduct).length>0?<div className={styles.dialogGallery}><img src={productImages(selectedProduct)[galleryIndex]} alt={selectedProduct.name+' image '+(galleryIndex+1)} loading="eager"/>{productImages(selectedProduct).length>1&&<><button type="button" className={styles.galleryPrev} aria-label="Previous image" onClick={()=>setGalleryIndex(index=>(index-1+productImages(selectedProduct).length)%productImages(selectedProduct).length)}>‹</button><button type="button" className={styles.galleryNext} aria-label="Next image" onClick={()=>setGalleryIndex(index=>(index+1)%productImages(selectedProduct).length)}>›</button><span className={styles.galleryCount}>{galleryIndex+1} / {productImages(selectedProduct).length}</span></>}</div>:<span aria-hidden="true" />}</div>
          <div className={styles.dialogDetails}>
            {selectedProduct.collectionNames[0] && <p className={styles.category}>{selectedProduct.collectionNames[0]}</p>}
            <h2 id="product-dialog-title">{selectedProduct.name}</h2>
            <p className={styles.dialogPrice}>{activeVariant ? <>{money(Number(activeVariant.price))}{activeVariant.compare_at_price!=null&&Number(activeVariant.compare_at_price)>Number(activeVariant.price)&&<><del className={styles.comparePrice}>{money(Number(activeVariant.compare_at_price))}</del><span className={styles.saleTag}> Sale</span></>}</> : 'Price unavailable'}</p>
            {selectedProduct.description && <p className={styles.dialogDescription}>{selectedProduct.description}</p>}
            <div className={styles.productActions}>
              <button type="button" className={styles.modalIconButton} aria-label={wishlistIds.includes(selectedProduct.id)?'Remove from wishlist':'Add to wishlist'} title={wishlistIds.includes(selectedProduct.id)?'Remove from wishlist':'Add to wishlist'} aria-pressed={wishlistIds.includes(selectedProduct.id)} onClick={async()=>{if(!isAuthenticated){onRequireAuth();return;}if(!supabase)return;const {data:{session}}=await supabase.auth.getSession();if(!session?.user){onRequireAuth();return;}const saved=wishlistIds.includes(selectedProduct.id);const result=saved?await supabase.from('customer_wishlist').delete().eq('user_id',session.user.id).eq('product_id',selectedProduct.id):await supabase.from('customer_wishlist').insert({user_id:session.user.id,product_id:selectedProduct.id});if(result.error){setActionFeedback('Could not update wishlist. Please try again.');return;}setWishlistIds(current=>saved?current.filter(id=>id!==selectedProduct.id):[...current,selectedProduct.id]);setActionFeedback(saved?'Removed from wishlist.':'Added to wishlist.');}}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.7c0 4.2-8.8 10-8.8 10s-8.8-5.8-8.8-10a4.6 4.6 0 0 1 8.8-1.8 4.6 4.6 0 0 1 8.8 1.8Z"/></svg></button>
              <button type="button" className={styles.modalIconButton} aria-label="Share product" title="Share product" onClick={()=>void shareProduct(selectedProduct)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14.5C7.1 7.8 13.4 6.3 18.7 6.2V2.8L22 6.1l-3.3 3.3V6.2C13.2 6.3 8.2 8.8 4 14.5Z"/></svg></button>
            </div>
          </div>
        </div>
      </section>
    </div>}
  </section>;
}
