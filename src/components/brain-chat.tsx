"use client";
import { rehypeAnswerWords } from "@/lib/brain/answer-words";
import { answerPresentation } from "@/lib/brain/answer-presentation";
import { BrainTooltipButton } from "./brain-tooltip-button";
import { BrainChatControlIcon } from "./brain-chat-control-icon";
import { BrainAnswerFooter } from "./brain-answer-footer";
import { BrainAnswerReveal } from "./brain-answer-reveal";
import { useCallback, useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { readChatMemory } from "@/lib/brain/chat-memory";
import { consumeChatStream } from "@/lib/brain/chat-stream";
import type { BrainLanguage } from "@/lib/brain/answer";
import {
  historyCopy,
  compactChatTurns,
  readDeviceChats,
  chatExpiry,
  type ChatTurn as Turn,
  type DeviceChat,
} from "@/lib/brain/device-chats";
import { chatCopy } from "@/lib/brain/chat-copy";
import { adminChatCopy } from "@/lib/brain/chat-admin-copy";
import { sourceLabel, sourceDateLabel, evidenceCopy } from "@/lib/brain/source-label";
import { safeSource } from "@/lib/brain/chat-sources";
import { useSearchAvailability } from "@/lib/brain/use-search-availability";
import { BrainMessageActions } from "@/components/brain-message-actions";
import { BrainChatRow } from "@/components/brain-chat-row";
import { brandGeometry } from "@/lib/brand";
export function BrainChat({
  language,
  owner,
  requestTimeoutMs = 60_000,
}: {
  language: BrainLanguage;
  owner: string;
  requestTimeoutMs?: number;
}) {
  const c = chatCopy[language],
    a = adminChatCopy[language];
  const h = historyCopy[language];
  const availability = useSearchAvailability(language);
  const key = `suomihaku-chats-v2:${owner}:${language}`;
  const [chats, setChats] = useState<DeviceChat[]>([]),
    [chatId, setChatId] = useState(""),
    [saving, setSaving] = useState(false),
    [focused, setFocused] = useState(false),
    [filter, setFilter] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false),
    [searchOpen, setSearchOpen] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (searchOpen) searchInput.current?.focus();
  }, [searchOpen]);
  const bottom = useRef<HTMLDivElement>(null);
  const [turns, setTurns] = useState<Turn[]>([]),
    [question, setQuestion] = useState(""),
    [stage, setStage] = useState(""),
    [activity, setActivity] = useState<string[]>([]),
    [notice, setNotice] = useState(""),
    [icon, setIcon] = useState(""),
    [ready, setReady] = useState(false),
    [storage, setStorage] = useState(true);
  const [pendingQuestion, setPendingQuestion] = useState<{ question: string; askedAt: string } | null>(null);
  const active = useRef<AbortController | null>(null);
  const busy = !!stage;
  const [revealingAt, setRevealingAt] = useState<string | null>(null);
  const hasCompletedAnswer = turns.some(turn => turn.result.markdown.trim() && turn.askedAt !== revealingAt);
  const finishReveal = useCallback(() => setRevealingAt(null), []);
  useEffect(() => {
    try {
      // Remove the old automatic session copy without restoring it.
      sessionStorage.removeItem(`suomihaku-chat-v1:${owner}:${language}`);
      if (localStorage.getItem(key + ":enabled") === "true") {
        const saved = readDeviceChats(localStorage.getItem(key) ?? "[]");
        setChats(saved);
        const last = saved.at(-1);
        if (last) {
          setChatId(last.id);
          setTurns(last.turns);
        }
        setSaving(true);
        localStorage.setItem(key, JSON.stringify(saved));
      }
    } catch {
      setStorage(false);
    }
    setReady(true);
    const sync = (event: StorageEvent) => {
      if (
        event.key !== key &&
        event.key !== key + ":enabled" &&
        event.key !== null
      )
        return;
      try {
        const enabled = localStorage.getItem(key + ":enabled") === "true";
        setSaving(enabled);
        setChats(
          enabled ? readDeviceChats(localStorage.getItem(key) ?? "[]") : [],
        );
      } catch {
        setSaving(false);
        setStorage(false);
      }
    };
    window.addEventListener("storage", sync);
    return () => {
      active.current?.abort();
      window.removeEventListener("storage", sync);
    };
  }, [key, owner, language]);
  useEffect(() => {
    if (!focused) return;
    const header = document.querySelector(".site-header");
    const update = () =>
      document.documentElement.style.setProperty(
        "--chat-header-height",
        `${header?.getBoundingClientRect().height ?? 80}px`,
      );
    update();
    const observer = new ResizeObserver(update);
    if (header) observer.observe(header);
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (sidebarOpen) setSidebarOpen(false);
        else setFocused(false);
      }
    };
    window.addEventListener("keydown", close);
    return () => {
      observer.disconnect();
      window.removeEventListener("keydown", close);
      document.documentElement.style.removeProperty("--chat-header-height");
    };
  }, [focused, sidebarOpen]);
  // On small screens history is a separate full-screen view. Keep keyboard
  // focus inside it, and restore the opener when returning to the conversation.
  useEffect(() => {
    if (!focused || !sidebarOpen) return;
    const panel = document.getElementById("brain-sidebar");
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const header = document.querySelector<HTMLElement>(".site-header");
    const wasInert = header?.inert ?? false;
    const mobile = window.matchMedia("(max-width: 700px)");
    const sync = () => {
      if (header) header.inert = mobile.matches || wasInert;
      if (mobile.matches) panel?.querySelector<HTMLButtonElement>("[data-close-sidebar]")?.focus();
    };
    sync();
    mobile.addEventListener("change", sync);
    const trap = (event: KeyboardEvent) => {
      if (!mobile.matches || event.key !== "Tab" || !panel) return;
      const targets = [...panel.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), summary, a[href]')]
        .filter(element => element.getClientRects().length > 0);
      const first = targets[0], last = targets.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    panel?.addEventListener("keydown", trap);
    return () => {
      mobile.removeEventListener("change", sync);
      panel?.removeEventListener("keydown", trap);
      if (header) header.inert = wasInert;
      requestAnimationFrame(() => {
        const trigger = document.querySelector<HTMLButtonElement>('[data-open-sidebar]');
        if (trigger) trigger.focus();
        else if (opener?.isConnected && opener !== document.body) opener.focus();
      });
    };
  }, [focused, sidebarOpen]);
  const previousReveal = useRef<string | null>(null);
  useEffect(() => {
    const justFinished = !!previousReveal.current && !revealingAt;
    previousReveal.current = revealingAt;
    if (revealingAt) {
      bottom.current?.parentElement?.querySelector("[data-revealing]")?.scrollIntoView({ block: "start" });
    } else if (justFinished) {
      return;
    } else if (icon === "coffee" && notice) {
      bottom.current?.parentElement?.scrollTo({ top: 0 });
    } else bottom.current?.scrollIntoView({ block: "nearest" });
  }, [turns, stage, icon, notice, pendingQuestion, revealingAt]);
  function persist(next: DeviceChat[], enabled = saving) {
    setChats(next);
    if (!enabled) return;
    // A different tab can revoke saving while this request is still running.
    try {
      if (localStorage.getItem(key + ":enabled") !== "true") {
        setSaving(false);
        return;
      }
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      setStorage(false);
    }
  }
  function keep(next: Turn[], targetId = chatId) {
    const bounded = compactChatTurns(next);
    setTurns(bounded);
    const id = targetId || crypto.randomUUID();
    setChatId(id);
    persist(
      [
        ...chats.filter(
          (v) => v.id !== id && Date.now() - v.updatedAt < chatExpiry,
        ),
        {
          id,
          title:
            chats.find((v) => v.id === id)?.title ||
            next[0]?.question.slice(0, 100),
          updatedAt: Date.now(),
          turns: bounded,
        },
      ].slice(-5),
    );
  }
  function fresh() {
    setIcon("");
    setChatId("");
    setTurns([]);
    setPendingQuestion(null);
    setQuestion("");
    setNotice("");
    setFilter("");
  }
  function toggleSave(enabled: boolean) {
    try {
      if (enabled) {
        localStorage.setItem(key, JSON.stringify(chats));
        localStorage.setItem(key + ":enabled", "true");
      } else {
        localStorage.removeItem(key);
        localStorage.removeItem(key + ":enabled");
      }
      setSaving(enabled);
      setStorage(true);
    } catch {
      setStorage(false);
    }
  }
  function removeChat(id: string) {
    persist(chats.filter((v) => v.id !== id));
    if (id === chatId) fresh();
  }
  function download() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            title:
              chats.find((v) => v.id === chatId)?.title || turns[0]?.question,
            messages: turns,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob),
      link = document.createElement("a");
    link.href = url;
    link.download = "suomihaku-chat.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function ask() {
    if (busy || !question.trim() || !availability.available) return;
    // Homepage submissions are new threads; only the open chat supplies context.
    const history = focused ? turns : [];
    const targetId = focused && chatId ? chatId : crypto.randomUUID();
    if (!focused) {
      setChatId(targetId);
      setTurns([]);
    setPendingQuestion(null);
      setFilter("");
    }
    setFocused(true);
    const q = question.trim();
    const askedAt = new Date().toISOString(),
      started = performance.now();
    setNotice("");
    setIcon("");
    setQuestion("");
    setPendingQuestion({ question: q, askedAt });
    setActivity([c.understand]);
    setStage(c.understand);
    const abort = new AbortController();
    active.current = abort;
    const timer = setTimeout(() => abort.abort(new DOMException("Request deadline", "TimeoutError")), requestTimeoutMs);
    try {
      let messages = [
        ...history.slice(-4).flatMap((t) => [
          { role: "user", content: t.question },
          { role: "assistant", content: t.result.markdown.slice(0, 6000) },
        ]),
        { role: "user", content: q },
      ];
      while (
        messages.length > 1 &&
        new TextEncoder().encode(JSON.stringify(messages)).length > 9000
      )
        messages = messages.slice(2);
      const response = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language,
          messages,
          memory: [...history].reverse().find((t) => t.result.memory)?.result
            .memory,
        }),
        signal: abort.signal,
      });
      if (response.status === 429) {
        const event = await response.json().catch(()=>({kind:"busy"})) as {kind:string;reset?:string};
        if(["daily","monthly"].includes(event.kind)) availability.limit(event);
        else {setIcon("busy");setNotice(a.busy);}
        return;
      }
      if (!response.ok || !response.body) throw Error();
      await consumeChatStream(response.body, (frame) => {
        const event = JSON.parse(frame);
        if (
          event.type === "progress" &&
          ["understand", "retrieve", "verify", "format"].includes(event.stage)
        ) {
          const next = c[event.stage as "understand"];
          setStage(next);
          setActivity((previous) => previous.at(-1) === next
            ? previous
            : [...previous, next].slice(-12));
        } else if (event.type === "result") {
          if (
            typeof event.markdown !== "string" ||
            !Array.isArray(event.sources)
          )
            throw Error();
          setRevealingAt(askedAt);
          keep(
            [
              ...history,
              {
                question: q,
                askedAt,
                answeredAt: new Date().toISOString(),
                elapsedMs: Math.round(performance.now() - started),
                result: {
                  markdown: event.markdown,
                  sources: event.sources,
                  memory: readChatMemory(event.memory),
                },
              },
            ].slice(-10),
            targetId,
          );
          setPendingQuestion(null);
        } else if (event.type === "limit") {
          if(["daily","monthly"].includes(event.kind)) availability.limit(event);
          const reset = new Date(event.reset);
          setIcon(event.kind === "busy" ? "busy" : "coffee");
          setNotice(
            event.kind === "busy"
              ? a.busy
              : event.kind === "daily"
                ? a.day.replace(
                    "{time}",
                    new Intl.DateTimeFormat(language, {
                      timeZone: "Europe/Helsinki",
                      hour: "2-digit",
                      minute: "2-digit",
                    }).format(reset),
                  )
                : event.kind === "monthly"
                  ? a.month.replace(
                      "{date}",
                      new Intl.DateTimeFormat(language, {
                        timeZone: "Europe/Helsinki",
                        dateStyle: "long",
                        timeStyle: "short",
                      }).format(reset),
                    )
                  : c.error,
          );
        } else if (event.type === "error") {
          setNotice(event.code === "timeout" ? c.timeout : c.error);
        } else throw Error();
      });
    } catch {
      setNotice(abort.signal.aborted ? (abort.signal.reason?.name === "TimeoutError" ? c.timeout : c.cancelled) : c.error);
    } finally {
      clearTimeout(timer);
      active.current = null;
      void availability.refresh();
      setStage("");
      setActivity([]);
    }
  }
  return (
    <section
      className={`search-card brain-chat ${focused ? "brain-workspace" : ""} ${sidebarOpen ? "" : "brain-sidebar-collapsed"}`}
      id="ask"
      aria-labelledby="brain-chat-heading"
    >
      {focused && sidebarOpen && (
        <aside
          id="brain-sidebar"
          className="brain-sidebar"
          aria-label={h.history}
        >
          <div className="brain-sidebar-tools">
            <button type="button" disabled={busy} onClick={() => { fresh(); if (window.matchMedia("(max-width: 700px)").matches) setSidebarOpen(false); }}>
              {h.new}
            </button>
            <BrainTooltipButton
              type="button"
              className="brain-icon-button"
              label={h.search}
              aria-expanded={searchOpen}
              aria-controls="brain-history-search"
              onClick={() => {
                setSearchOpen(!searchOpen);
                setFilter("");
              }}
            >
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <circle cx="10" cy="10" r="6" />
                <path d="m15 15 5 5" />
              </svg>
            </BrainTooltipButton>
            <BrainTooltipButton
              type="button"
              className="brain-icon-button"
              data-close-sidebar
              label={h.hideSidebar}
              aria-expanded={true}
              aria-controls="brain-sidebar"
              onClick={() => setSidebarOpen(false)}
            >
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <path d="M9 4v16m7-11-3 3 3 3" />
              </svg>
            </BrainTooltipButton>
          </div>
          {searchOpen && (
            <input
              id="brain-history-search"
              ref={searchInput}
              aria-label={h.search}
              placeholder={h.search}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          )}
          <nav className="brain-chat-list" aria-label={h.history}>
            {chats
              .filter((v) =>
                (v.title || v.turns[0]?.question || "")
                  .toLocaleLowerCase()
                  .includes(filter.toLocaleLowerCase()),
              )
              .map((chat) => (
                <BrainChatRow
                  key={chat.id}
                  chat={chat}
                  language={language}
                  selected={chat.id === chatId}
                  disabled={busy}
                  onSelect={() => {
                    const recent = chats.filter(
                      (v) => Date.now() - v.updatedAt < chatExpiry,
                    );
                    const selected = recent.find((v) => v.id === chat.id);
                    if (!selected) {
                      persist(recent);
                      fresh();
                      return;
                    }
                    if (window.matchMedia("(max-width: 700px)").matches) setSidebarOpen(false);
                    setChatId(chat.id);
                    setTurns(chat.turns);
                    setPendingQuestion(null);
                    setQuestion("");
                    setNotice("");
                    setIcon("");
                    persist(
                      recent.map((v) =>
                        v.id === chat.id ? { ...v, updatedAt: Date.now() } : v,
                      ),
                    );
                  }}
                  onDelete={() => removeChat(chat.id)}
                  onRename={(title) =>
                    persist(
                      chats.map((v) =>
                        v.id === chat.id
                          ? { ...v, title, updatedAt: Date.now() }
                          : v,
                      ),
                    )
                  }
                />
              ))}
          </nav>
          <details className="brain-settings">
            <summary>
              <span>{h.settings}</span>
              <svg
                className="brain-settings-chevron"
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </summary>
            <label>
              <input
                type="checkbox"
                checked={saving}
                disabled={!ready || busy}
                onChange={(e) => toggleSave(e.target.checked)}
              />{" "}
              {h.save}
            </label>
            <p className="search-note">{h.note}</p>
            <button
              type="button"
              disabled={busy || !chats.length}
              onClick={() => {
                persist([]);
                fresh();
              }}
            >
              {h.clear}
            </button>
          </details>
          {!saving && <p className="search-note">{h.off}</p>}
        </aside>
      )}
      <div className="brain-main">
        <div className="brain-workspace-heading">
          <div className="brain-heading-labels">
            {focused && !sidebarOpen && (
              <BrainTooltipButton
                type="button"
                className="brain-icon-button"
                data-open-sidebar
                label={h.showSidebar}
                aria-expanded={false}
                aria-controls="brain-sidebar"
                onClick={() => setSidebarOpen(true)}
              >
                <svg
                  aria-hidden="true"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <path d="M9 4v16m4-11 3 3-3 3" />
                </svg>
              </BrainTooltipButton>
            )}
            <div>
              <h2 id="brain-chat-heading" className={focused ? "sr-only" : undefined}>{c.title}</h2>
              {focused && !saving && (
                <p className="brain-temporary">{h.temporary}</p>
              )}
            </div>
          </div>
          {focused && (
            <BrainTooltipButton
              type="button"
              className="brain-close brain-icon-button"
              onClick={() => setFocused(false)}
              label={h.close}
            >
              <BrainChatControlIcon kind="close" />
            </BrainTooltipButton>
          )}
        </div>
        {!focused && <p className="muted">{c.intro}</p>}

        <div className="brain-conversation" hidden={!focused}>
          {!(icon === "coffee" && notice) &&
            turns.map((t, i) => {
              const presentation = answerPresentation(t.result.markdown);
              return (
              <article className="brain-turn" key={t.askedAt ?? i}>
                <div className="brain-user-group">
                  <div className="brain-user-message" aria-label={c.you}>
                    <p className="brain-question">{t.question}</p>
                  </div>
                  <BrainMessageActions
                    language={language}
                    text={t.question}
                    at={t.askedAt}
                    kind="question"
                  />
                </div>
                <div className="brain-assistant-message" aria-label={c.answer}>
                  <BrainAnswerReveal animate={!!t.askedAt && t.askedAt === revealingAt} onComplete={finishReveal}>
                  <Markdown
                    remarkPlugins={[remarkGfm]}
                    rehypePlugins={[rehypeAnswerWords]}
                    skipHtml
                    components={{
                      a: ({ href, children }) =>
                        href?.match(/^#source-\d+$/) ? (
                          <a
                            className="brain-citation"
                            href={
                              t.result.sources[Number(href.slice(8)) - 1]
                                ?.url &&
                              safeSource(
                                t.result.sources[Number(href.slice(8)) - 1].url,
                              )
                                ? t.result.sources[Number(href.slice(8)) - 1]
                                    .url
                                : undefined
                            }
                            target="_blank"
                            rel="noreferrer"
                          >
                            {children}
                          </a>
                        ) : href &&
                          [
                            "https://creativecommons.org/licenses/by/4.0/",
                            "https://creativecommons.org/licenses/by-sa/4.0/",
                          ].includes(href) ? (
                          <a href={href} target="_blank" rel="noreferrer">
                            {children}
                          </a>
                        ) : (
                          <span>{children}</span>
                        ),
                      table: ({ children }) => (
                        <div
                          className="brain-answer-table"
                          tabIndex={0}
                          role="region"
                          aria-label={c.answer}
                        >
                          <table>{children}</table>
                        </div>
                      ),
                      img: () => null,
                    }}
                  >
                    {presentation.body}
                  </Markdown>
                  </BrainAnswerReveal>
                  <div className="brain-answer-extras" hidden={!!t.askedAt && t.askedAt === revealingAt}>
                  <BrainAnswerFooter
                    summary={t.result.sources.length > 0 || presentation.attribution
                      ? `${c.source} (${t.result.sources.filter(s => safeSource(s.url)).length})`
                      : undefined}
                    actions={<BrainMessageActions
                    language={language}
                    kind="answer"
                    at={t.answeredAt}
                    elapsedMs={t.elapsedMs}
                    text={t.result.markdown.replace(
                      /\[([^\]]+)\]\(#source-(\d+)\)/g,
                      (match, label: string, index: string) => {
                        const url = t.result.sources[Number(index) - 1]?.url;
                        return url && safeSource(url)
                          ? `[${label}](${url})`
                          : match;
                      },
                    )}
                  />}
                  >
                      {t.result.sources
                        .filter((s) => safeSource(s.url))
                        .map((s, j) => (
                          <p id={`turn-${i}-source-${j + 1}`} key={j}>
                            <a href={s.url} target="_blank" rel="noreferrer">
                              [{j + 1}]{" "}
                              {s.url.includes("statfin")
                                ? "Statistics Finland"
                                : s.url.includes("suomi.fi")
                                  ? "Suomi.fi / PTV"
                                  : new URL(s.url).hostname.endsWith("official-search.example.test")
                                    ? "Vero / Verohallinto"
                                    : new URL(s.url).hostname ===
                                        "en.ilmatieteenlaitos.fi"
                                      ? "FMI"
                                      : new URL(s.url).hostname}
                            </a>{" "}
                            · {sourceLabel(s.url, language)} · {s.period}
                            <br />
                            <small>
                              {sourceDateLabel(s, language)}
                            </small>
                          </p>
                        ))}
                      {presentation.attribution && <Markdown skipHtml>{presentation.attribution}</Markdown>}
                  </BrainAnswerFooter>
                  </div>
                </div>
              </article>
            ); })}
          {pendingQuestion && (
            <article className="brain-turn">
              <div className="brain-user-group">
                <div className="brain-user-message" aria-label={c.you}>
                  <p className="brain-question">{pendingQuestion.question}</p>
                </div>
                <BrainMessageActions language={language} kind="question" at={pendingQuestion.askedAt} text={pendingQuestion.question} />
              </div>
            </article>
          )}
          <div
            role="status"
            aria-live="polite"
            className={`brain-chat-status ${icon === "coffee" && notice ? "brain-coffee-break" : ""}`}
          >
            {icon && notice && (
              <svg
                width="32"
                height="32"
                viewBox="0 0 32 32"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                {icon === "coffee" ? (
                  <>
                    <path d="M7 13h16v9a5 5 0 0 1-5 5h-6a5 5 0 0 1-5-5zM23 14h3a4 4 0 0 1 0 8h-3M4 29h23M11 10c-4-4 4-4 0-8M18 10c-4-4 4-4 0-8" />
                  </>
                ) : (
                  <path d="M8 3h16M8 29h16M10 3v7l6 6-6 6v7M22 3v7l-6 6 6 6v7" />
                )}
              </svg>
            )}
            {busy ? (
              <div className="brain-processing">
                <svg
                  className="brain-processing-logo"
                  viewBox="-12 -12 124 120"
                  width="36"
                  height="36"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{
                    __html:
                      brandGeometry.replace(
                        '<circle cx="44"',
                        '<g class="brain-lens"><circle cx="44"',
                      ) + "</g>",
                  }}
                />
                <span className="brain-progress-announcement">{stage}</span>
                <ol className="brain-steps" aria-hidden="true">
                  {activity.map((step, index) => (
                    <li key={`${index}:${step}`} data-state={index === activity.length - 1 ? "active" : "done"}>
                      <svg className="brain-step-icon" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
                        {index === activity.length - 1
                          ? <><circle cx="10" cy="10" r="7" opacity=".2" /><path d="M10 3a7 7 0 0 1 7 7" /></>
                          : <path d="m5 10 3 3 7-7" />}
                      </svg>
                      <span className="brain-step-text">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : (
              <p>{notice}</p>
            )}
          </div>
          <div ref={bottom} />
        </div>
        {availability.message && <p className="search-note" role="status">{availability.message}</p>}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask();
          }}
        >
          <label className="brain-input-label" htmlFor="brain-question">
            {focused && turns.length ? c.followup : c.title}
          </label>
          <div className="brain-search-box">
            {!focused && chats.length > 0 && (
              <>
                <BrainTooltipButton type="button" className="brain-icon-button" label={h.open} onClick={() => setFocused(true)}>
                  <BrainChatControlIcon kind="open" />
                </BrainTooltipButton>
                <span className="brain-search-icon-divider" aria-hidden="true" />
              </>
            )}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="24"
              height="24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <circle cx="10" cy="10" r="6" />
              <path d="m15 15 5 5" />
            </svg>
            <input
              type="text"
              enterKeyHint="send"
              autoComplete="off"
              id="brain-question"
              value={question}
              maxLength={1500}
              placeholder={focused && turns.length ? c.followup : c.placeholder}
              disabled={!ready || busy || !availability.available}
              onChange={(e) => setQuestion(e.target.value)}
            />
            {busy ? (
              <BrainTooltipButton type="button" className="primary-button brain-stop-button" label={c.stop} onClick={() => active.current?.abort()}>
                <BrainChatControlIcon kind="stop" />
              </BrainTooltipButton>
            ) : (
              <button className="primary-button" disabled={!ready || !question.trim() || !availability.available}>
                {c.send} <span aria-hidden="true">↗</span>
              </button>
            )}
          </div>
          {!focused && (
            <div className="brain-home-save">
              <label>
                <input
                  type="checkbox"
                  checked={saving}
                  disabled={!ready || busy}
                  aria-describedby="brain-home-save-note"
                  onChange={(e) => toggleSave(e.target.checked)}
                />
                {h.save}
              </label>
              <p id="brain-home-save-note" className="search-note">
                {h.deviceNote}
              </p>
            </div>
          )}
          <div className="brain-chat-actions">
            {focused && (
              <BrainTooltipButton
                type="button"
                className="brain-icon-button"
                label={c.clear}
                disabled={busy || !ready}
                onClick={() => {
                  removeChat(chatId);
                  setNotice("");
                }}
              >
                <BrainChatControlIcon kind="clear" />
              </BrainTooltipButton>
            )}
            {focused && hasCompletedAnswer && (
              <BrainTooltipButton type="button" className="brain-icon-button" label={h.download} onClick={download}>
                <BrainChatControlIcon kind="download" />
              </BrainTooltipButton>
            )}
          </div>
        </form>
        <p className="brain-accuracy search-note">
          {c.accuracy} {evidenceCopy[language].note}
        </p>
        {!storage && <p>{c.storage}</p>}
        {turns.length === 10 && <p className="search-note">{h.recent}</p>}
      </div>
    </section>
  );
}
