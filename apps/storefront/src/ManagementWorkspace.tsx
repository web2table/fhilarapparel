import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { ManagementProductCatalog } from './ManagementProductCatalog';
import styles from './ManagementWorkspace.module.css';

export function ManagementWorkspacePortal() {
 const [user,setUser]=useState<User|null>(null);
 const [section,setSection]=useState<'overview'|'catalog'|'inventory'|'storefront'>('overview');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>setUser(data.session?.user??null));const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>setUser(session?.user??null));return()=>subscription.unsubscribe();},[]);
 async function signIn(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(!supabase){setError('Supabase auth is not configured.');return;}setBusy(true);setError('');const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error)setError(error.message);else setUser(data.user);setBusy(false);}
 async function signOut(){if(!supabase)return;await supabase.auth.signOut();setUser(null);}
 if(!user)return <main className={styles.portal}><section className={styles.login}><p>FHILAR · PRIVATE WORKSPACE</p><h1>Management Workspace</h1><span>Sign in with your authorized management account.</span><form onSubmit={signIn}><label>Email<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required /></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required /></label><button disabled={busy}>{busy?'Signing in…':'Sign in'}</button></form>{error&&<p role="alert" className={styles.error}>{error}</p>}</section></main>;
 if(user.app_metadata?.role!=='management')return <main className={styles.portal}><section className={styles.login}><p>ACCESS RESTRICTED</p><h1>Management role required</h1><span>This account is authenticated but is not assigned the trusted app_metadata role “management”. Contact your system administrator to provision access.</span><button onClick={()=>void signOut()}>Sign out</button><a href="/">← Return to storefront</a></section></main>;
 return <main className={styles.portal}><div className={styles.adminShell}><aside className={styles.sidebar}><div className={styles.brand}><img className={styles.brandLogo} src="https://raw.githubusercontent.com/web2table/fhilarapparel/main/fhilar1.png" alt="FHILAR logo" /><small>MANAGEMENT<br/>WORKSPACE</small></div><div className={styles.navLabel}>WORKSPACE</div><button className={styles.navItem} data-active={section==='overview'} onClick={()=>setSection('overview')}><span>⌂</span> Overview</button><button className={styles.navItem} data-active={section==='catalog'} onClick={()=>setSection('catalog')}><span>▦</span> Products &amp; catalog</button><button className={styles.navItem} data-active={section==='inventory'} onClick={()=>setSection('inventory')}><span>▤</span> Inventory</button><button className={styles.navItem} data-active={section==='storefront'} onClick={()=>setSection('storefront')}><span>✧</span> Storefront hero</button><div className={styles.sidebarFooter}><div className={styles.avatar}>{(user.email||'M').slice(0,1).toUpperCase()}</div><div className={styles.identity}><strong>{user.email}</strong><small>Management account</small></div><button onClick={()=>void signOut()}>Sign out</button></div></aside><section className={styles.adminMain}><header className={styles.portalHeader}><span>FHILAR MANAGEMENT</span><span>{user.email}</span></header><ManagementProductCatalog view={section} onNavigate={setSection} /></section></div></main>;
}
