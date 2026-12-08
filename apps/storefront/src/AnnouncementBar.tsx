import { useEffect,useState } from 'react';
import styles from './AnnouncementBar.module.css';
import { supabase } from './lib/supabase';

export function AnnouncementBar(){
  const [messages,setMessages]=useState<string[]>([]);
  const [enabled,setEnabled]=useState(false);
  const [active,setActive]=useState(0);
  useEffect(()=>{
    if(!supabase)return;
    let cancelled=false;
    const load=async()=>{const {data}=await supabase!.from('storefront_settings').select('announcement_enabled,announcement_messages').eq('id','main').maybeSingle();if(cancelled||!data)return;setEnabled(data.announcement_enabled===true);setMessages(Array.isArray(data.announcement_messages)?data.announcement_messages.filter((x):x is string=>typeof x==='string'&&x.trim().length>0):[]);};
    void load();const refresh=()=>void load();window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);
    return ()=>{cancelled=true;window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);};
  },[]);
  useEffect(()=>{if(messages.length<2)return;const timer=window.setInterval(()=>setActive(index=>(index+1)%messages.length),4500);return()=>window.clearInterval(timer);},[messages]);
  if(!enabled||!messages.length)return null;
  return <div className={styles.bar} role="region" aria-label="Store announcements"><span key={active} className={styles.message}>{messages[active]}</span>{messages.length>1&&<span className={styles.position} aria-hidden="true">{messages.map((_,i)=><i key={i} className={i===active?styles.active:''}/>)}</span>}</div>;
}
