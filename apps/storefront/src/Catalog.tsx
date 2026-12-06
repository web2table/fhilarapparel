import { useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';
import styles from './Catalog.module.css';

type Product = { id: string; slug: string; name: string; description: string | null; featured: boolean; metadata: Record<string, unknown> | null };
type Variant = { id: string; product_id: string; name: string; sku: string | null; size: string | null; color: string | null; price: number; compare_at_price: number | null; inventory_quantity: number; is_active: boolean };
type Collection = { id: string; slug: string; name: string };
type ProductCollection = { product_id: string; collection_id: string };
type CatalogItem = Product & { variants: Variant[]; collectionNames: string[] };
export type BagAddition = { productId: string; variantId: string; name: string; variantLabel: string; unitPrice: number; quantity: number };
type Props = { onAddToBag: (addition: BagAddition) => void; isAuthenticated: boolean; onRequireAuth: () => void };

const money = (value: number) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 2 }).format(value);
const previewSlots = ['01', '02', '03'];

export function Catalog({ onAddToBag, isAuthenticated, onRequireAuth }: Props) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [error, setError] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<CatalogItem | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [addedNotice, setAddedNotice] = useState('');
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [wishlistMessage, setWishlistMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function loadCatalog() {
      if (!supabase) { setLoading(false); return; }
      setLoading(true);
      const [productsResult, variantsResult, collectionsResult, linksResult] = await Promise.all([
        supabase.from('products').select('id,slug,name,description,featured,metadata').eq('status', 'active').order('featured', { ascending: false }).order('name'),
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
      if (error) { setWishlistMessage('Wishlist is temporarily unavailable. Please try again.'); return; }
      setWishlistIds((data ?? []).map((row: { product_id: string }) => row.product_id));
    }
    void loadWishlist();
    return () => { cancelled = true; };
  }, [isAuthenticated]);

  const showPreview = !loading && !error && items.length === 0;
  const activeVariant = useMemo(() => selectedProduct?.variants.find((variant) => variant.id === selectedVariantId) ?? null, [selectedProduct, selectedVariantId]);
  const openProduct = (product: CatalogItem) => {
    setSelectedProduct(product);
    setSelectedVariantId(product.variants.find((variant) => variant.inventory_quantity > 0)?.id ?? product.variants[0]?.id ?? '');
    setQuantity(1);
    setAddedNotice('');
  };
  const closeProduct = () => { setSelectedProduct(null); setAddedNotice(''); };
  const productImage = (product: CatalogItem) => {
    const metadata = product.metadata ?? {};
    return typeof metadata.image_url === 'string' ? metadata.image_url : Array.isArray(metadata.images) && typeof metadata.images[0] === 'string' ? metadata.images[0] : null;
  };

  return <section className={styles.catalog} id="shop" aria-labelledby="catalog-title">
    <div className={styles.heading}><div><p className={styles.eyebrow}>FHILAR</p><h2 id="catalog-title">Shop</h2></div>{showPreview && <span className={styles.previewBadge}>Layout preview · not real listings</span>}</div>
    {!supabase && <p className={styles.notice}>Store catalog is not connected yet. These are layout-only placeholders.</p>}
    {loading && <p className={styles.notice} role="status">Loading products…</p>}
    {error && <p className={styles.notice} role="alert">{error}</p>}
    {showPreview && <div className={styles.grid}>{previewSlots.map((slot) => <article className={styles.card} key={slot}>
      <div className={styles.image}><span className={styles.placeholderLabel}>Product image<br />placeholder {slot}</span></div>
      <div className={styles.details}><p className={styles.previewTag}>Preview only</p><h3>Product name placeholder</h3><p className={styles.price}>Price placeholder</p><p className={styles.stock}>Product details will appear here</p><span className={styles.previewAction}>Product page preview unavailable until real catalog data is added</span></div>
    </article>)}</div>}
    {items.length > 0 && <div className={styles.grid}>{items.map((product) => {
      const prices = product.variants.map((variant) => Number(variant.price)).filter(Number.isFinite);
      const low = Math.min(...prices); const high = Math.max(...prices); const onSale = product.variants.some(variant => variant.compare_at_price != null && Number(variant.compare_at_price) > Number(variant.price));
      const image = productImage(product);
      const available = product.variants.reduce((sum, variant) => sum + Math.max(0, variant.inventory_quantity), 0);
      return <button className={styles.productCardButton} type="button" key={product.id} onClick={() => openProduct(product)} aria-label={'View ' + product.name}>
        <article className={styles.card}>
          <div className={styles.image}>{image ? <img src={image} alt={product.name} loading="lazy" /> : <span className={styles.placeholderLabel}>Product image<br />placeholder</span>}{available === 0 && <b className={styles.soldOut}>Sold out</b>}</div>
          <div className={styles.details}>{product.collectionNames[0] && <p className={styles.category}>{product.collectionNames[0]}</p>}<h3>{product.name}</h3><p className={styles.price}>{low === high ? money(low) : money(low) + ' – ' + money(high)}{onSale&&<span className={styles.saleTag}> Sale</span>}</p><p className={styles.stock}>{available > 0 ? 'Available' : 'Currently unavailable'}</p><span className={styles.cardAction}>View product <span aria-hidden="true">↗</span></span></div>
        </article>
      </button>;
    })}</div>}
    {selectedProduct && <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeProduct(); }}>
      <section className={styles.productDialog} role="dialog" aria-modal="true" aria-labelledby="product-dialog-title">
        <button type="button" className={styles.dialogClose} onClick={closeProduct} aria-label="Close product details">×</button>
        <div className={styles.dialogGrid}>
          <div className={styles.dialogImage}>{productImage(selectedProduct) ? <img src={productImage(selectedProduct)!} alt={selectedProduct.name} /> : <span className={styles.placeholderLabel}>Product image<br />placeholder</span>}</div>
          <div className={styles.dialogDetails}>
            {selectedProduct.collectionNames[0] && <p className={styles.category}>{selectedProduct.collectionNames[0]}</p>}
            <h2 id="product-dialog-title">{selectedProduct.name}</h2>
            <p className={styles.dialogPrice}>{activeVariant ? <>{money(Number(activeVariant.price))}{activeVariant.compare_at_price!=null&&Number(activeVariant.compare_at_price)>Number(activeVariant.price)&&<><del className={styles.comparePrice}>{money(Number(activeVariant.compare_at_price))}</del><span className={styles.saleTag}> Sale</span></>}</> : 'Price unavailable'}</p>
            {selectedProduct.description && <p className={styles.dialogDescription}>{selectedProduct.description}</p>}
            <label className={styles.fieldLabel} htmlFor="variant-choice">Variant</label>
            <select id="variant-choice" className={styles.variantSelect} value={selectedVariantId} onChange={(event) => { setSelectedVariantId(event.target.value); setQuantity(1); }}>
              {selectedProduct.variants.map((variant) => <option key={variant.id} value={variant.id} disabled={variant.inventory_quantity <= 0}>{[variant.size, variant.color, variant.name].filter(Boolean).join(' · ')}{variant.inventory_quantity <= 0 ? ' — Sold out' : ''}</option>)}
            </select>
            {activeVariant && <p className={styles.stock}>{activeVariant.inventory_quantity > 0 ? activeVariant.inventory_quantity + ' available' : 'Sold out'}</p>}
            <label className={styles.fieldLabel} htmlFor="product-quantity">Quantity</label>
            <div className={styles.quantityControl}><button type="button" onClick={() => setQuantity((value) => Math.max(1, value - 1))} disabled={quantity <= 1}>−</button><input id="product-quantity" type="number" min="1" max={activeVariant?.inventory_quantity ?? 1} value={quantity} onChange={(event) => setQuantity(Math.max(1, Math.min(Number(event.target.value) || 1, activeVariant?.inventory_quantity ?? 1)))} /><button type="button" onClick={() => setQuantity((value) => Math.min(value + 1, activeVariant?.inventory_quantity ?? value))} disabled={!activeVariant || quantity >= activeVariant.inventory_quantity}>+</button></div>
            <div className={styles.productActions}><button type="button" className={styles.addButton} disabled={!activeVariant || activeVariant.inventory_quantity <= 0} onClick={() => { if (!isAuthenticated) { onRequireAuth(); return; } if (!activeVariant) return; onAddToBag({ productId:selectedProduct.id, variantId:activeVariant.id, name:selectedProduct.name, variantLabel:[activeVariant.size,activeVariant.color,activeVariant.name].filter(Boolean).join(' · '), unitPrice:Number(activeVariant.price), quantity }); setAddedNotice('Added to bag'); }}>Add to bag</button><button type="button" className={styles.wishlistButton} aria-pressed={wishlistIds.includes(selectedProduct.id)} onClick={async () => { if (!isAuthenticated) { onRequireAuth(); return; } if (!supabase) { setWishlistMessage('Wishlist service is not configured.'); return; } setWishlistMessage(''); const { data: { session } } = await supabase.auth.getSession(); if (!session?.user) { onRequireAuth(); return; } const saved = wishlistIds.includes(selectedProduct.id); const result = saved ? await supabase.from('customer_wishlist').delete().eq('user_id',session.user.id).eq('product_id',selectedProduct.id) : await supabase.from('customer_wishlist').insert({user_id:session.user.id,product_id:selectedProduct.id}); if (result.error) { setWishlistMessage('Could not update wishlist. Please try again.'); return; } setWishlistIds(current => saved ? current.filter(id=>id!==selectedProduct.id) : [...current,selectedProduct.id]); setWishlistMessage(saved?'Removed from wishlist.':'Saved to your account wishlist.'); }}>{wishlistIds.includes(selectedProduct.id)?'♥ Saved to wishlist':'♡ Add to wishlist'}</button></div>
            {addedNotice && <p className={styles.addedNotice} role="status">{addedNotice} ✓</p>}{wishlistMessage && <p className={styles.addedNotice} role="status">{wishlistMessage}</p>}
          </div>
        </div>
      </section>
    </div>}
  </section>;
}
