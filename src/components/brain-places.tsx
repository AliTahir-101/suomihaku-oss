"use client";
import {useEffect,useId,useRef,useState} from "react";
import type {Map as LeafletMap, Marker} from "leaflet";
import type {BrainLanguage} from "@/lib/brain/answer";
import {placeCopy,placeMapUrl,type PlaceResults} from "@/lib/brain/place-results";
import "leaflet/dist/leaflet.css";
export function BrainPlaces({data,language}:{data:PlaceResults;language:BrainLanguage}) {
 const mapId=useId(), cards=useRef(new Map<string,HTMLLIElement>());
 const c=placeCopy[language], [open,setOpen]=useState(false), [selected,setSelected]=useState<string|null>(null), [failed,setFailed]=useState(false);
 const host=useRef<HTMLDivElement>(null), map=useRef<LeafletMap|null>(null), markers=useRef(new Map<string,Marker>());
 useEffect(()=>{
  if(!open || !host.current) return;
  let cancelled=false; const activeMarkers=markers.current;
  void import("leaflet").then(L=>{
   if(cancelled || !host.current) return;
   const m=L.map(host.current,{scrollWheelZoom:false,zoomAnimation:false,fadeAnimation:false});map.current=m;
   L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'}).on("tileerror",()=>{if(!cancelled)setFailed(true);}).addTo(m);
   const bounds:L.LatLngTuple[]=[];
   data.items.forEach((p,i)=>{
    if(p.lat===null || p.lon===null) return;
    bounds.push([p.lat,p.lon]);
    const label=`${i+1}. ${p.name || c.unnamed}`;
    const marker=L.marker([p.lat,p.lon],{title:label,alt:label,keyboard:true,icon:L.divIcon({className:"brain-place-pin",html:`<span>${i+1}</span>`,iconSize:[30,30],iconAnchor:[15,15]})}).addTo(m);
    const popup=document.createElement("span");popup.textContent=label;marker.bindPopup(popup);
    marker.on("click",()=>{setSelected(p.id);cards.current.get(p.id)?.scrollIntoView({block:"nearest",behavior:"instant"});}); activeMarkers.set(p.id,marker);
   });
   if(bounds.length)m.fitBounds(bounds,{padding:[30,30],maxZoom:14});else m.setView([64,26],5);
  }).catch(()=>{if(!cancelled)setFailed(true);});
  return ()=>{cancelled=true;map.current?.remove();map.current=null;activeMarkers.clear();};
 },[open,data,c.unnamed]);
 function select(id:string){setSelected(id);const marker=markers.current.get(id);if(marker){map.current?.panTo(marker.getLatLng(),{animate:false});marker.openPopup();}}
 return <section className="brain-places" aria-label={`${c.title}: ${data.municipality}`}>
  <div className="brain-places-heading"><strong>{c.title} · {data.municipality}</strong><button type="button" aria-expanded={open} aria-controls={mapId} onClick={()=>{setOpen(!open);setFailed(false);}}>{open?c.hide:c.show}</button></div>
  <p>{c.note}</p>
  <p>{c.subset} {data.items.length} {c.of} {data.truncated?c.atLeast+" ":""}{data.matched} {c.matched}{data.snapshot && <> · {c.date}: {new Intl.DateTimeFormat(language,{dateStyle:"medium",timeZone:"UTC"}).format(new Date(data.snapshot))}</>}</p>
  {!open && <small>{c.privacy}</small>}
  {open && <div id={mapId} ref={host} className="brain-place-map" aria-label={c.title} />}
  {failed && <p role="status">{c.unavailable}</p>}
  {data.items.length===0 && <p>{c.noPlaces}</p>}
  <ol className="brain-place-list">{data.items.map((p,i)=><li key={p.id} ref={node=>{if(node)cards.current.set(p.id,node);else cards.current.delete(p.id);}} data-selected={selected===p.id}>
   <button type="button" onClick={()=>select(p.id)} aria-pressed={selected===p.id}>{i+1}. {p.name || c.unnamed}</button>
   <small>{c[p.operatorType]}{p.lat===null?` · ${c.missing}`:p.approximate?` · ${c.approximate}`:""}</small>
   <div><a href={`https://www.openstreetmap.org/${p.id}`} target="_blank" rel="noopener noreferrer">{c.source}</a>{placeMapUrl(p) && <> · <a href={placeMapUrl(p)!} target="_blank" rel="noopener noreferrer">{c.directions}</a></>}</div>
  </li>)}</ol>
  <small>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">{c.attribution}</a> · {"ODbL"}</small>
 </section>;
}
