import { useEffect,useState } from 'react';
import styles from './AnnouncementBar.module.css';
import { supabase } from './lib/supabase';

export function AnnouncementBar(){
  const [messages,setMessages]=useState<string[]>([]);
  const [enabled,setEnabled]=useState(false);
  useEffect(()=>{
    if(!supabase)return;
    let cancelled=false;
    const load=async()=>{const {data}=await supabase!.from('storefront_settings').select('announcement_enabled,announcement_messages').eq('id','main').maybeSingle();if(cancelled||!data)return;setEnabled(data.announcement_enabled===true);setMessages(Array.isArray(data.announcement_messages)?data.announcement_messages.filter((x):x is string=>typeof x==='string'&&x.trim().length>0):[]);};
    void load();const refresh=()=>void load();window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);
    return ()=>{cancelled=true;window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);};
  },[]);
  if(!enabled||!messages.length)return null;
  const renderMessages=(group:number)=>Array.from({length:3},(_,repeat)=>messages.map((message,i)=><span className={styles.message} key={group+'-'+repeat+'-'+i}>{message}</span>)).flat();
  return <div className={styles.bar} role="region" aria-label="Store announcements">
    <div className={styles.ticker}>
      <div className={styles.track}>
        <div className={styles.messageGroup}>{renderMessages(0)}</div>
        <div className={styles.messageGroup} aria-hidden="true">{renderMessages(1)}</div>
      </div>
    </div>
  </div>;
}
