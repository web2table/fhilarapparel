import { useEffect, useState } from 'react';
import styles from './MarketingHome.module.css';
import { supabase } from './lib/supabase';

type CampaignSettings = Record<string, unknown>;
type FeaturedProduct = {id:string;name:string;slug:string;metadata:Record<string,unknown>|null;price:number|null};
const asset = (value:unknown): value is string => typeof value==='string' && /^https?:\/\//i.test(value.trim());

export function MarketingHome({ onShop }: { onShop:()=>void }) {
  const [settings,setSettings]=useState<CampaignSettings>({});
  const [featured,setFeatured]=useState<FeaturedProduct[]>([]);
  useEffect(()=>{
    let cancelled=false;
    if(!supabase)return;
    const client=supabase;
    const refreshSettings=()=>client.from('storefront_settings').select('*').eq('id','main').maybeSingle().then(({data})=>{if(!cancelled&&data)setSettings(data as CampaignSettings);});
    void refreshSettings();
    const onFocus=()=>{void refreshSettings();};
    window.addEventListener('focus',onFocus);
    document.addEventListener('visibilitychange',onFocus);
    Promise.all([
      supabase.from('products').select('id,name,slug,metadata').eq('status','active').eq('featured',true).order('created_at',{ascending:false}).limit(4),
      supabase.from('product_variants').select('product_id,price').eq('is_active',true)
    ]).then(([products,variants])=>{
      if(cancelled||products.error||variants.error)return;
      const prices=new Map<string,number>();
      (variants.data||[]).forEach(v=>{const price=Number(v.price);if(Number.isFinite(price)&&(!prices.has(v.product_id)||price<prices.get(v.product_id)!))prices.set(v.product_id,price);});
      setFeatured((products.data||[]).map(p=>({...p,price:prices.get(p.id)??null})));
    });
    return ()=>{cancelled=true;window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onFocus);};
  },[]);
  const videoUrl=[settings.campaign_video_url].find(asset);
  const imageUrl=[settings.hero_image_url].find(asset);
  const gallery=Array.from(new Set([imageUrl,...(Array.isArray(settings.campaign_gallery)?settings.campaign_gallery.filter((value):value is string=>asset(value)):[])].filter((value):value is string=>asset(value))));
  const title=typeof settings.marketing_headline==='string'&&settings.marketing_headline.trim()?settings.marketing_headline:'Everyday, elevated.';
  const subtitle=typeof settings.marketing_subheadline==='string'&&settings.marketing_subheadline.trim()?settings.marketing_subheadline:'Thoughtfully chosen essentials. Made to become part of your everyday.';
  const caption=typeof settings.marketing_caption==='string'&&settings.marketing_caption.trim()?settings.marketing_caption:'FHILAR · THE EVERYDAY EDIT';
  return <div className={styles.page}>
    <section className={styles.campaign} aria-labelledby="fhilar-campaign-title">
      <div className={styles.media}>
        {videoUrl?<video src={videoUrl} poster={imageUrl} autoPlay muted loop playsInline controls={false} aria-label="FHILAR campaign film"/>:imageUrl?<img src={imageUrl} alt="FHILAR fashion campaign" fetchPriority="high"/>:<div className={styles.mediaPlaceholder}><span>FHILAR</span><small>Campaign imagery will appear here</small></div>}
        <span className={styles.mediaCaption}>{caption}</span>
      </div>
      <div className={styles.copy}>
        <p className={styles.kicker}>ELEVATED EVERYDAY BASICS</p>
        <h1 id="fhilar-campaign-title">{title}</h1>
        <p>{subtitle}</p>
        <button type="button" onClick={onShop}>Discover the collection <span aria-hidden="true">↗</span></button>
      </div>
    </section>
    {featured.length>0&&<section className={styles.featured} aria-labelledby="fhilar-featured-title"><header><div><p className={styles.kicker}>THE FHILAR EDIT</p><h2 id="fhilar-featured-title">Featured pieces</h2></div><button type="button" onClick={onShop}>Shop all</button></header><div className={styles.productImages}>{featured.map((product,index)=>{const metadata=product.metadata||{};const image=Array.isArray(metadata.images)?metadata.images.find(asset):asset(metadata.image_url)?metadata.image_url:null;return <button type="button" key={product.id} onClick={onShop}><span>{image?<img src={image} alt={product.name} loading="lazy"/>:<i className={styles.blankImage}/>}</span><strong>{product.name}</strong><small className={styles.productIndex}>{String(index+1).padStart(2,'0')}</small><p>{product.price===null?'Explore piece':new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'}).format(product.price)}</p></button>;})}</div></section>}
    <section id="explore" className={styles.gallerySection} aria-labelledby="fhilar-gallery-title"><header className={styles.galleryHeading}><p className={styles.kicker}>{typeof settings.campaign_gallery_eyebrow==='string'&&settings.campaign_gallery_eyebrow.trim()?settings.campaign_gallery_eyebrow:'THE FHILAR VISUAL JOURNAL'}</p><h2 id="fhilar-gallery-title">{typeof settings.campaign_gallery_title==='string'&&settings.campaign_gallery_title.trim()?settings.campaign_gallery_title:'In the everyday.'}</h2>{typeof settings.campaign_gallery_description==='string'&&settings.campaign_gallery_description.trim()&&<p className={styles.galleryDescription}>{settings.campaign_gallery_description}</p>}</header>{gallery.length>0?<div className={styles.editorialGallery}>{gallery.map((src,index)=><figure key={src} className={styles.editorialFrame}><img src={src} alt={'FHILAR campaign editorial '+(index+1)} loading="lazy"/></figure>)}</div>:<p className={styles.galleryDescription}>Discover the FHILAR visual journal.</p>}</section>
    
  </div>;
}
