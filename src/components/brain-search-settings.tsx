"use client";
import { useState } from "react";
import type { BrainLanguage } from "@/lib/brain/answer";
import { adminChatCopy } from "@/lib/brain/chat-admin-copy";
import { searchControlCopy } from "@/lib/brain/search-control-copy";
import type { SearchSettings } from "@/lib/brain/chat-limits";
type State = {
  provider?: "ollama" | "cloudflare" | "openai";
  model?: string;
  localBudget?: { used: number; limit: number; reset: string } | null;
  settings: SearchSettings;
  usage: { daily: number; monthly: number; reservedMicroUsd: number };
  publicEnabled?: boolean;
  resets: { daily: string; monthly: string };
};
export function BrainSearchSettings({
  language,
  initial,
}: {
  language: BrainLanguage;
  initial: State;
}) {
  const c = adminChatCopy[language], controls=searchControlCopy[language];
  const [data, setData] = useState(initial),
    [settings, setSettings] = useState(initial.settings),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <section className="brain-preview" data-testid="brain-search-controls">
      <p>{controls.note}</p>
      {!data.publicEnabled && <p>{controls.private}</p>}
      <p>{controls.security}</p>
      {data.model && (
        <p className="search-note">
          {c.provider}: {data.model}
        </p>
      )}
      {data.provider === "ollama" && (
        <p className="search-note">{c.localModel}</p>
      )}
      {data.localBudget && (
        <p className="search-note">
          {c.localBudget} {data.localBudget.used} / {data.localBudget.limit}.{" "}
          {c.reset}:{" "}
          {new Intl.DateTimeFormat(language, {
            timeZone: "Europe/Helsinki",
            dateStyle: "medium",
            timeStyle: "short",
          }).format(new Date(data.localBudget.reset))}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          void fetch("/api/admin/search-settings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(settings),
          })
            .then(async (r) => {
              if (!r.ok) throw Error();
              setData(await r.json());
              setMessage(c.saved);
            })
            .catch(() => setMessage(c.error))
            .finally(() => setBusy(false));
        }}
      >
        <label>
          <select
            aria-label={c.title}
            value={settings.live ? "live" : "draft"}
            disabled={busy}
            onChange={(e) =>
              setSettings({ ...settings, live: e.target.value === "live" })
            }
          >
            <option value="draft">{c.draft}</option>
            <option value="live" disabled={!data.publicEnabled}>{c.live}</option>
          </select>
        </label>
        <div className="brain-controls">
          {(["daily", "monthly"] as const).map((k) => (
            <label key={k}>
              {c[k]}
              <input
                type="number"
                min={0}
                max={k === "daily" ? 1000 : 10000}
                required
                value={settings[k]}
                disabled={busy}
                onChange={(e) =>
                  setSettings({ ...settings, [k]: Number(e.target.value) })
                }
              />
              <small>
                {c.usage}: {data.usage[k]} / {data.settings[k]}
                <br />
                {c.reset}:{" "}
                {new Intl.DateTimeFormat(language, {
                  timeZone: "Europe/Helsinki",
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(data.resets[k]))}
              </small>
            </label>
          ))}
        </div>
        <div className="brain-controls">
          {(["dailyBudgetCents","dailyStopCents"] as const).map(k=><label key={k}>
            {k==="dailyBudgetCents"?controls.budget:controls.stop}
            <input type="number" min={0} max={k==="dailyStopCents"?settings.dailyBudgetCents/100:1000} step="0.01" required disabled={busy} value={settings[k]/100} onChange={e=>setSettings({...settings,[k]:Math.round(Number(e.target.value)*100)})}/>
          </label>)}
        </div>
        <div className="brain-controls">
          <label>{controls.timeout}
            <input type="number" min={30} max={300} step={1} required disabled={busy}
              value={settings.maxQuestionSeconds} aria-describedby="question-timeout-hint"
              onChange={e=>setSettings({...settings,maxQuestionSeconds:Number(e.target.value)})}/>
            <small id="question-timeout-hint">{controls.timeoutHint}</small>
          </label>
        </div>
        <p>{controls.reserved}: ${(data.usage.reservedMicroUsd/1000000).toFixed(4)}</p>
        <button className="primary-button" disabled={busy}>
          {c.save}
        </button>
      </form>
      <button type="button" disabled={busy} onClick={()=>{
        setBusy(true);
        void fetch("/api/admin/search-settings/test",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(settings)})
          .then(async r=>{if(!r.ok || !(await r.json() as {passed?:boolean}).passed) throw Error();setMessage(controls.passed);})
          .catch(()=>setMessage(controls.failed)).finally(()=>setBusy(false));
      }}>{controls.test}</button>
      <p role="status">{message}</p>
      <a href={`/${language}#ask`}>{c.preview} ↗</a>
    </section>
  );
}
