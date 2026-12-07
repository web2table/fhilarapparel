import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import styles from './Checkout.module.css';
import { supabase } from './lib/supabase';

type Feature = { properties: Record<string, any>; geometry: { coordinates: [number, number] } };

export function AddressLookup() {
  const [query,setQuery]=useState('');
  const [features,setFeatures]=useState<Feature[]>([]);
  const [selected,setSelected]=useState<Feature|null>(null);
  const [status,setStatus]=useState('');
  const [userId,setUserId]=useState<string|null>(null);
  const mapHost=useRef<HTMLDivElement|null>(null);
  useEffect(()=>{let active=true;void supabase?.auth.getUser().then(({data})=>{if(active)setUserId(data.user?.id??null);});return()=>{active=false;};},[]);
  useEffect(()=>{if(query.trim().length<3||selected){setFeatures([]);return;}const controller=new AbortController();const timer=window.setTimeout(async()=>{try{const response=await fetch('https://photon.komoot.io/api/?'+new URLSearchParams({q:query,limit:'5',lang:'en'}),{signal:controller.signal});if(!response.ok)throw new Error('Lookup failed');const json=await response.json();setFeatures((json.features??[]).filter((f:Feature)=>String(f.properties.country??'').toLowerCase().includes('philippines')||String(f.properties.countrycode??'').toLowerCase()==='ph'));}catch(error){if(!controller.signal.aborted)setStatus('Suggestions unavailable. Please fill the address fields manually.');}},350);return()=>{window.clearTimeout(timer);controller.abort();};},[query,selected]);
  useEffect(()=>{if(!selected||!mapHost.current)return;const [lon,lat]=selected.geometry.coordinates;const map=new maplibregl.Map({container:mapHost.current,style:'https://tiles.openfreemap.org/styles/liberty',center:[lon,lat],zoom:15});map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');const marker=new maplibregl.Marker({draggable:true}).setLngLat([lon,lat]).addTo(map);return()=>{marker.remove();map.remove();};},[selected]);
  const choose=(feature:Feature)=>{setSelected(feature);setFeatures([]);setQuery([feature.properties.name,feature.properties.street,feature.properties.city,feature.properties.state].filter(Boolean).join(', '));setStatus('Location selected. Review your address details below and confirm to save.');};
  const confirm=async()=>{if(!selected||!userId||!supabase){setStatus('Sign in to save this address to your FHILAR account.');return;}const p=selected.properties;const [longitude,latitude]=selected.geometry.coordinates;const {error}=await supabase.from('customer_addresses').upsert({user_id:userId,address_line:[p.housenumber,p.street,p.name].filter(Boolean).join(' '),barangay:String(p.district??p.suburb??p.neighbourhood??''),city:String(p.city??p.town??p.municipality??''),province:String(p.state??''),postal_code:String(p.postcode??''),latitude,longitude,is_default:true,updated_at:new Date().toISOString()},{onConflict:'user_id,is_default'});setStatus(error?'Could not save address. Please retry.':'Confirmed and saved to your account.');if(error)console.error('Customer address save failed:',error.message);};
  return <div className={styles.addressLookup}><label className={styles.full}>Search delivery location<input value={query} onChange={e=>{setQuery(e.target.value);setSelected(null);setStatus('');}} placeholder="Street, building, barangay or landmark" autoComplete="off"/></label>{features.length>0&&<ul className={styles.addressSuggestions} role="listbox">{features.map((f,i)=><li key={i}><button type="button" onClick={()=>choose(f)}>{[f.properties.name,f.properties.street,f.properties.city,f.properties.state].filter(Boolean).join(', ')}</button></li>)}</ul>}{selected&&<><div ref={mapHost} className={styles.addressMap} aria-label="Map showing selected delivery location"/><p className={styles.geocoderNote}>Map tiles © OpenFreeMap · OpenStreetMap contributors</p><button type="button" className={styles.confirmAddress} onClick={()=>void confirm()}>Confirm location and save to account</button></>}<p className={styles.geocoderNote}>Autocomplete by Photon (OpenStreetMap). Please verify the manually editable address fields below.</p>{status&&<p className={styles.notice} role="status">{status}</p>}</div>;
}
