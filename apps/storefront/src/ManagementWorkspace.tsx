import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { AccountPanel } from './AccountPanel';
import { ManagementProductCatalog, type ManagementSection } from './ManagementProductCatalog';
import styles from './ManagementWorkspace.module.css';

const groups:{label:string;items:{id:ManagementSection;label:string;icon:string}[]}[]=[
 {label:'WORKSPACE',items:[{id:'overview',label:'Dashboard',icon:'⌂'},{id:'orders',label:'Orders',icon:'▣'},{id:'catalog',label:'Products',icon:'▦'},{id:'inventory',label:'Inventory',icon:'▤'}]},
 {label:'STOREFRONT',items:[{id:'storefront',label:'Campaign',icon:'✧'},{id:'media',label:'Media library',icon:'▧'},{id:'about',label:'About page',icon:'¶'}]}
];
const titles:Record<ManagementSection,string>={overview:'Dashboard',orders:'Orders',catalog:'Products',inventory:'Inventory',storefront:'Campaign editor',media:'Media library',about:'About page'};
export function ManagementWorkspacePortal(){
 const [user,setUser]=useState<User|null>(null);const [section,setSection]=useState<ManagementSection>('overview');
 useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>setUser(data.session?.user??null));const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>setUser(session?.user??null));return()=>subscription.unsubscribe();},[]);
 async function signOut(){if(!supabase)return;await supabase.auth.signOut();setUser(null);}
 if(!user)return <AccountPanel onClose={()=>{void supabase?.auth.getSession().then(({data})=>{const current=data.session?.user??null;if(current?.app_metadata?.role==='management'){setUser(current);window.location.hash='/management';return;}window.location.hash='/home';});}}/>;
 if(user.app_metadata?.role!=='management')return <main className={styles.portal}><section className={styles.login}><p>ACCESS RESTRICTED</p><h1>Management role required</h1><span>This account is authenticated but is not assigned the trusted app_metadata role “management”. Contact your system administrator to provision access.</span><button onClick={()=>void signOut()}>Sign out</button><a href="/">← Return to storefront</a></section></main>;
 return <main className={styles.portal}><div className={styles.adminShell}><aside className={styles.sidebar}><div className={styles.brand}><img className={styles.brandLogo} src="https://raw.githubusercontent.com/web2table/fhilarapparel/main/fhilar1.png" alt="FHILAR"/><div><strong>FHILAR</strong><small>MANAGEMENT WORKSPACE</small></div></div>{groups.map(group=><nav className={styles.navGroup} key={group.label} aria-label={group.label}><div className={styles.navLabel}>{group.label}</div>{group.items.map(item=><button key={item.id} type="button" className={styles.navItem} data-active={section===item.id} aria-current={section===item.id?'page':undefined} onClick={()=>setSection(item.id)}><span aria-hidden="true">{item.icon}</span>{item.label}</button>)}</nav>)}<div className={styles.sidebarFooter}><div className={styles.avatar}>{(user.email||'M').slice(0,1).toUpperCase()}</div><div className={styles.identity}><strong>{user.email}</strong><small>Management account</small></div><button onClick={()=>void signOut()}>Sign out</button></div></aside><section className={styles.adminMain}><header className={styles.portalHeader}><div><small>FHILAR MANAGEMENT</small><strong>{titles[section]}</strong></div><span>{user.email}</span></header><ManagementProductCatalog view={section} onNavigate={setSection}/></section></div></main>;
}