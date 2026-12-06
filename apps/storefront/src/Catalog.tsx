import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import styles from './Catalog.module.css';

type Product = { id: string; slug: string; name: string; description: string | null; featured: boolean; metadata: Record<string, unknown> | null };
type Variant = { id: string; product_id: string; name: string; sku: string | null; size: string | null; color: string | null; price: number; compare_at_price: number | null; inventory_quantity: number; is_active: boolean };
type Collection = { id: string; slug: string; name: string };
type ProductCollection = { product_id: string; collection_id: string };
type CatalogItem = Product & { variants: Variant[]; collectionNames: string[] };

const money = (value: number) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 2 }).format(value);
const previewSlots = ['01', '02', '03'];

export function Catalog() {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [error, setError] = useState<string | null>(null);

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

  const showPreview = !loading && !error && items.length === 0;

  return <section className={styles.catalog} id="shop" aria-labelledby="catalog-title">
    <div className={styles.heading}><div><p className={styles.eyebrow}>FHILAR</p><h2 id="catalog-title">Shop</h2></div>{showPreview && <span className={styles.previewBadge}>Layout preview · not real listings</span>}</div>
    {!supabase && <p className={styles.notice}>Store catalog is not connected yet. These are layout-only placeholders.</p>}
    {loading && <p className={styles.notice} role="status">Loading products…</p>}
    {error && <p className={styles.notice} role="alert">{error}</p>}
    {showPreview && <div className={styles.grid}>{previewSlots.map((slot) => <article className={styles.card} key={slot}>
      <div className={styles.image}><span className={styles.placeholderLabel}>Product image<br />placeholder {slot}</span></div>
      <div className={styles.details}><p className={styles.previewTag}>Preview only</p><h3>Product name placeholder</h3><p className={styles.price}>Price placeholder</p><p className={styles.stock}>Product details will appear here</p></div>
    </article>)}</div>}
    {items.length > 0 && <div className={styles.grid}>{items.map((product) => {
      const prices = product.variants.map((variant) => Number(variant.price)).filter(Number.isFinite);
      const low = Math.min(...prices); const high = Math.max(...prices);
      const metadata = product.metadata ?? {};
      const image = typeof metadata.image_url === 'string' ? metadata.image_url : Array.isArray(metadata.images) && typeof metadata.images[0] === 'string' ? metadata.images[0] : null;
      const available = product.variants.reduce((sum, variant) => sum + Math.max(0, variant.inventory_quantity), 0);
      const sizes = [...new Set(product.variants.map((variant) => variant.size).filter((size): size is string => Boolean(size)))];
      const colors = [...new Set(product.variants.map((variant) => variant.color).filter((color): color is string => Boolean(color)))];
      return <article className={styles.card} key={product.id}>
        <div className={styles.image}>{image ? <img src={image} alt={product.name} loading="lazy" /> : <span className={styles.placeholderLabel}>Product image<br />placeholder</span>}{available === 0 && <b className={styles.soldOut}>Sold out</b>}</div>
        <div className={styles.details}>{product.collectionNames[0] && <p className={styles.category}>{product.collectionNames[0]}</p>}<h3>{product.name}</h3><p className={styles.price}>{low === high ? money(low) : money(low) + ' – ' + money(high)}</p>{product.description && <p className={styles.description}>{product.description}</p>}{(sizes.length > 0 || colors.length > 0) && <p className={styles.options}>{[sizes.length ? 'Sizes ' + sizes.join(', ') : '', colors.length ? colors.join(' · ') : ''].filter(Boolean).join(' / ')}</p>}<p className={styles.stock}>{available > 0 ? available + (available === 1 ? ' piece' : ' pieces') + ' available' : 'Currently unavailable'}</p></div>
      </article>;
    })}</div>}
  </section>;
}
