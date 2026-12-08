import { useEffect, useState } from 'react';
import styles from './MarketingHome.module.css';
import { supabase } from './lib/supabase';

type CampaignSettings = Record<string, unknown>;
type Product = { id:string; name:string; slug:string; featured:boolean; metadata:Record<string,unknown>|null };

const asset = (value:unknown): value is string => typeof value==='string' && /^https?:\/\//i.test(value.trim());

export function MarketingHome({ onShop }: { onShop:()=>void }) {
  const [settings,setSettings]=useState<CampaignSettings>({});
  const [products,setProducts]=useState<Product[]>([]);
  useEffect(()=>{
    let cancelled=false;
    if(!supabase)return;
    Promise.all([
      supabase.from('storefront_settings').select('*').eq('id','main').maybeSingle(),
      supabase.from('products').select('id,name,slug,featured,metadata').eq('status','active').eq('featured',true).order('created_at',{ascending:false}).limit(4),
    ]).then(([settingsResult,productsResult])=>{
      if(cancelled)return;
      if(settingsResult.data)setSettings(settingsResult.data as CampaignSettings);
      if(productsResult.data)setProducts(productsResult.data as Product[]);
    });
    return ()=>{cancelled=true;};
  },[]);
  const videoUrl=[settings.hero_video_url,settings.campaign_video_url,settings.marketing_video_url].find(asset);
  const imageUrl=[settings.marketing_image_url,settings.campaign_image_url,settings.hero_image_url].find(asset)
    || products.map(p=>Array.isArray(p.metadata?.images)?p.metadata?.images[0]:p.metadata?.image_url).find(asset);
  const title=typeof settings.marketing_headline==='string'&&settings.marketing_headline.trim()?settings.marketing_headline:'Everyday, elevated.';
  const subtitle=typeof settings.marketing_subheadline==='string'&&settings.marketing_subheadline.trim()?settings.marketing_subheadline:'Thoughtfully chosen essentials. Made to become part of your everyday.';
  return <div className={styles.page}>
    <section className={styles.campaign} aria-labelledby="fhilar-campaign-title">
      <div className={styles.media}>
        {videoUrl?<video src={videoUrl} poster={imageUrl} autoPlay muted loop playsInline controls={false} aria-label="FHILAR campaign film"/>:imageUrl?<img src={imageUrl} alt="FHILAR fashion campaign" fetchPriority="high"/>:<div className={styles.mediaPlaceholder}><span>FHILAR</span><small>Campaign imagery will appear here</small></div>}
        <span className={styles.mediaCaption}>FHILAR · THE EVERYDAY EDIT</span>
      </div>
      <div className={styles.copy}>
        <p className={styles.kicker}>ELEVATED EVERYDAY BASICS</p>
        <h1 id="fhilar-campaign-title">{title}</h1>
        <p>{subtitle}</p>
        <button type="button" onClick={onShop}>Discover the collection <span aria-hidden="true">↗</span></button>
      </div>
    </section>
    {products.length>0&&<section className={styles.featured} aria-labelledby="campaign-featured-title">
      <header><div><p className={styles.kicker}>A LITTLE FHILAR IN YOUR DAY</p><h2 id="campaign-featured-title">In the spotlight</h2></div><button type="button" onClick={onShop}>Shop all <span aria-hidden="true">↗</span></button></header>
      <div className={styles.productImages}>{products.map((product,index)=>{
        const metadata=product.metadata??{};
        const images=Array.isArray(metadata.images)?metadata.images.filter(asset):[];
        const src=images[0]||(asset(metadata.image_url)?metadata.image_url:'');
        return <button type="button" key={product.id} onClick={onShop} aria-label={'Explore '+product.name}><span>{src?<img src={src} alt={product.name} loading="lazy"/>:<span className={styles.blankImage}/>}</span><small>0{index+1}</small></button>;
      })}</div>
    </section>}
    <section className={styles.brandNote}><p className={styles.kicker}>MADE FOR YOUR EVERYDAY</p><h2>Less fuss.<br/><em>More feeling.</em></h2><p>Easy pieces, considered details, and the confidence of wearing something that feels like you.</p><button type="button" onClick={onShop}>Find your favorites <span aria-hidden="true">↗</span></button></section>
  </div>;
}
