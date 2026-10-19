"use client";
import { useRef, useState } from "react";
import type { BrainLanguage } from "@/lib/brain/answer";
import { historyCopy, type DeviceChat } from "@/lib/brain/device-chats";
import { chatCopy } from "@/lib/brain/chat-copy";
import { safeSource } from "@/lib/brain/chat-sources";
export function BrainChatRow({ chat, language, selected, disabled, onSelect, onDelete, onRename }: {
 chat: DeviceChat; language: BrainLanguage; selected: boolean; disabled: boolean;
 onSelect: () => void; onDelete: () => void; onRename: (title: string) => void;
}) {
 const h = historyCopy[language], c = chatCopy[language];
 const title = chat.title || chat.turns[0]?.question.slice(0,100) || h.new;
 const [editing, setEditing] = useState(false), [name, setName] = useState(title), [feedback, setFeedback] = useState("");
 const menu = useRef<HTMLDetailsElement>(null);
 const trigger = useRef<HTMLElement>(null);
 async function copy() {
   try {
     const text = chat.turns.map(t => `${c.you}: ${t.question}\n\n${c.answer}: ${t.result.markdown.replace(/\[([^\]]+)\]\(#source-(\d+)\)/g, (match, label: string, index: string) => {
       const url = t.result.sources[Number(index)-1]?.url;
       return url && safeSource(url) ? `[${label}](${url})` : match;
     })}`).join("\n\n---\n\n");
     await navigator.clipboard.writeText(title + "\n\n" + text); setFeedback(c.copied);
   } catch { setFeedback(c.copyFailed); }
 }
 return <div className="brain-history-row" data-selected={selected}>
   <div className="brain-history-row-top">
     <button type="button" className="brain-history-title" aria-current={selected ? "true" : undefined} title={title} disabled={disabled} onClick={onSelect}>{title}</button>
     <details ref={menu} className="brain-row-menu" onToggle={e => { if (e.currentTarget.open) requestAnimationFrame(() => menu.current?.querySelector(".brain-row-actions")?.scrollIntoView({ block: "nearest" })); }} onKeyDown={e => { if(e.key === "Escape") { e.stopPropagation(); if(menu.current) menu.current.open = false; trigger.current?.focus(); } }}>
       <summary ref={trigger} aria-label={`${h.actions}: ${title}`}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg></summary>
       <div className="brain-row-actions">
         <button type="button" onClick={() => void copy()}>{h.copyChat}</button>
         <button type="button" disabled={disabled} onClick={() => { setName(title); setEditing(true); if(menu.current) menu.current.open = false; }}>{h.rename}</button>
         <button type="button" disabled={disabled} onClick={onDelete}>{h.remove}</button>
         <span aria-live="polite">{feedback}</span>
       </div>
     </details>
   </div>
   {editing && <form className="brain-rename" onSubmit={e => { e.preventDefault(); if(name.trim()) { onRename(name.trim()); setEditing(false); trigger.current?.focus(); } }}>
     <input aria-label={h.title} autoFocus maxLength={100} value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>{if(e.key === "Escape") {e.stopPropagation();setEditing(false);trigger.current?.focus();}}} />
     <button type="submit" disabled={disabled || !name.trim()}>{h.saveTitle}</button>
     <button type="button" onClick={()=>{setEditing(false);trigger.current?.focus();}}>{h.cancel}</button>
   </form>}
 </div>;
}
