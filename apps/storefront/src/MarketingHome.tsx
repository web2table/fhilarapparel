import { useEffect, useState } from 'react';
import styles from './MarketingHome.module.css';
import { supabase } from './lib/supabase';

type CampaignSettings = Record<string, unknown>;

const asset = (value:unknown): value is string => typeof value==='string' && /^https?:\/\//i.test(value.trim());

export function MarketingHome({ onShop }: { onShop:()=>void }) {
  const [settings,setSettings]=useState<CampaignSettings>({});
  useEffect(()=>{
    let cancelled=false;
    if(!supabase)return;
    supabase.from('storefront_settings').select('*').eq('id','main').maybeSingle().then(({data})=>{if(!cancelled&&data)setSettings(data as CampaignSettings);});
    return ()=>{cancelled=true;};
  },[]);
  const videoUrl=[settings.campaign_video_url].find(asset);
  const imageUrl=[settings.hero_image_url].find(asset);
  const gallery=Array.isArray(settings.campaign_gallery)?settings.campaign_gallery.filter((value):value is string=>asset(value)&&value!==imageUrl):[];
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
    {gallery.length>0&&<section id="explore" className={styles.editorialGallery} aria-label="FHILAR campaign photography">{gallery.map((src,index)=><figure key={src} className={styles.editorialFrame}><img src={src} alt={`FHILAR campaign editorial ${index+1}`} loading="lazy"/></figure>)}</section>}
    <section id="about" className={styles.brandNote}><p className={styles.kicker}>MADE FOR YOUR EVERYDAY</p><h2>Less fuss.<br/><em>More feeling.</em></h2><p>Easy pieces, considered details, and the confidence of wearing something that feels like you.</p><button type="button" onClick={onShop}>Find your favorites <span aria-hidden="true">↗</span></button></section>
  </div>;
}
