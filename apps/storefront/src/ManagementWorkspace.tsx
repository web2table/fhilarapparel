import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { AccountPanel } from './AccountPanel';
import { ManagementProductCatalog } from './ManagementProductCatalog';
import styles from './ManagementWorkspace.module.css';

export function ManagementWorkspacePortal() {
 const [user,setUser]=useState<User|null>(null);
 const [section,setSection]=useState<'overview'|'catalog'|'inventory'|'storefront'>('overview');

 useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>setUser(data.session?.user??null));const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>setUser(session?.user??null));return()=>subscription.unsubscribe();},[]);

 async function signOut(){if(!supabase)return;await supabase.auth.signOut();setUser(null);}
 if(!user)return <AccountPanel onClose={()=>{void supabase?.auth.getSession().then(({data})=>{const current=data.session?.user??null;if(current?.app_metadata?.role==='management'){setUser(current);window.location.hash='/management';return;}window.location.hash='/home';});}} />;
 if(user.app_metadata?.role!=='management')return <main className={styles.portal}><section className={styles.login}><p>ACCESS RESTRICTED</p><h1>Management role required</h1><span>This account is authenticated but is not assigned the trusted app_metadata role “management”. Contact your system administrator to provision access.</span><button onClick={()=>void signOut()}>Sign out</button><a href="/">← Return to storefront</a></section></main>;
 return <main className={styles.portal}><div className={styles.adminShell}><aside className={styles.sidebar}><div className={styles.brand}><img className={styles.brandLogo} src="https://raw.githubusercontent.com/web2table/fhilarapparel/main/fhilar1.png" alt="FHILAR logo" /><small>MANAGEMENT<br/>WORKSPACE</small></div><div className={styles.navLabel}>WORKSPACE</div><button type="button" className={styles.navItem} data-active={section==='overview'} aria-current={section==='overview'?'page':undefined} onClick={()=>{setSection('overview');}}><span>⌂</span> Overview</button><button type="button" className={styles.navItem} data-active={section==='catalog'} aria-current={section==='catalog'?'page':undefined} onClick={()=>{setSection('catalog');}}><span>▦</span> Products &amp; catalog</button><button type="button" className={styles.navItem} data-active={section==='inventory'} aria-current={section==='inventory'?'page':undefined} onClick={()=>{setSection('inventory');}}><span>▤</span> Inventory</button><button type="button" className={styles.navItem} data-active={section==='storefront'} aria-current={section==='storefront'?'page':undefined} onClick={()=>{setSection('storefront');}}><span>✧</span> Storefront hero</button><div className={styles.sidebarFooter}><div className={styles.avatar}>{(user.email||'M').slice(0,1).toUpperCase()}</div><div className={styles.identity}><strong>{user.email}</strong><small>Management account</small></div><button onClick={()=>void signOut()}>Sign out</button></div></aside><section className={styles.adminMain}><header className={styles.portalHeader}><span>FHILAR MANAGEMENT</span><span>{user.email}</span></header><ManagementProductCatalog view={section} onNavigate={setSection} /></section></div></main>;
}
