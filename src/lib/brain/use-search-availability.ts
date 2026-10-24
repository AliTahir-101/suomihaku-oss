"use client";
import { useCallback, useEffect, useState } from "react";
import type { BrainLanguage } from "./answer";
import { adminChatCopy } from "./chat-admin-copy";
import { securityCopy } from "./security-copy";
type Availability={available:boolean;kind?:string;reset?:string;requestTimeoutMs?:number};
export function useSearchAvailability(language:BrainLanguage) {
 const [state,setState]=useState<Availability>({available:false});
 const refresh=useCallback(async()=>{
  try { const response=await fetch("/api/search",{cache:"no-store",signal:AbortSignal.timeout(5000)});
   const raw=await response.json() as Availability;
   setState(response.ok && typeof raw.available==="boolean" ? raw : {available:false,kind:"unavailable"});
  } catch {setState({available:false,kind:"unavailable"});}
 },[]);
 useEffect(()=>{
  void refresh();
  const timer=setInterval(()=>void refresh(),30000);
  const focus=()=>void refresh(); window.addEventListener("focus",focus);
  return ()=>{clearInterval(timer);window.removeEventListener("focus",focus);};
 },[refresh]);
 let message="";
 if(!state.available && state.kind) {
  const date=state.reset?new Date(state.reset):null,c=adminChatCopy[language];
  message=date && Number.isFinite(date.getTime()) && ["daily","monthly"].includes(state.kind)
   ? state.kind==="daily" ? c.day.replace("{time}",new Intl.DateTimeFormat(language,{timeZone:"Europe/Helsinki",hour:"2-digit",minute:"2-digit"}).format(date))
     : c.month.replace("{date}",new Intl.DateTimeFormat(language,{timeZone:"Europe/Helsinki",dateStyle:"long",timeStyle:"short"}).format(date))
   : securityCopy[language].unavailable;
 }
 return {available:state.available,requestTimeoutMs:state.requestTimeoutMs,message,refresh,limit:(value:{kind:string;reset?:string})=>setState({available:false,...value})};
}
