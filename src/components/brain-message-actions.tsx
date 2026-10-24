"use client";
import { BrainTooltipButton } from "./brain-tooltip-button";
import { useState } from "react";
import type { BrainLanguage } from "@/lib/brain/answer";
import { chatCopy } from "@/lib/brain/chat-copy";

export function BrainMessageActions({ language, text, at, elapsedMs, kind }: {
  language: BrainLanguage; text: string; at?: string; elapsedMs?: number; kind: "question" | "answer";
}) {
  const c = chatCopy[language];
  const [feedback, setFeedback] = useState("");
  const date = at && Number.isFinite(Date.parse(at)) ? new Date(at) : null;
  const locale = typeof navigator === "undefined" ? language : navigator.language;
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback(c.copied);
    } catch { setFeedback(c.copyFailed); }
  }
  return <div className="brain-message-actions">
    <BrainTooltipButton type="button" className="brain-copy" label={kind === "question" ? c.copyQuestion : c.copyAnswer} onClick={() => void copy()}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3"/></svg>
    </BrainTooltipButton>
    {date && <time dateTime={at} title={new Intl.DateTimeFormat(locale, { dateStyle: "full", timeStyle: "long", hourCycle: "h23" }).format(date)}>{new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date)}</time>}
    {typeof elapsedMs === "number" && Number.isFinite(elapsedMs) && elapsedMs >= 0 && <span>{c.answeredIn.replace("{seconds}", new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(elapsedMs / 1000))}</span>}
    <span className="brain-copy-feedback" aria-live="polite">{feedback}</span>
  </div>;
}
