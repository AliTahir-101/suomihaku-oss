import { guidanceContext } from "./web-sections";
import {
  sourcePolicy,
  readableUrl,
  officialHits,
  approvedUrl as officialUrl,
  limitedText,
  publicQuery,
  type WebHit,
} from "./web-policy";
import type { WebPlan } from "./web-plan";
import { officialSearchPassages } from "./official-search-content";
export type WebPage = {
  savedPassages?: string[];
  url: string;
  html: string;
  retrievedAt: string;
  savedState?: "fresh" | "snapshot" | "stale";
};
export type WebEvidence = WebHit & {
  /** Server-minted exact-passage/participant ownership, never client/model metadata. */
  guidance?: import("./prepared-guidance-scope").GuidanceSupport;
  guidanceContract?: "prepared-guidance-v1";
  /** Set only after saved-passage identity and source-scope checks. Never from the client. */
  scopeVerified?: true;
  quote: string | null;
  retrievedAt: string;
  sourceUpdatedAt: string | null;
  passages?: string[];
  savedState?: "fresh" | "snapshot" | "stale";
  readStatus?: "unavailable" | "no-passage";
};
export type WebDependencies = {
  cached?: (plan: WebPlan, signal: AbortSignal) => Promise<WebHit[]>;
  search: (query: string, signal: AbortSignal) => Promise<unknown>;
  read: (url: string, signal: AbortSignal) => Promise<WebPage>;
  reserve: () => Promise<void>;
};
export async function braveSearch(
  query: string,
  key: string,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
) {
  if (!key) throw Error("WEB_CONFIG");
  const url = new URL("https://api.search.brave.com/res/v1/web/search");
  url.search = new URLSearchParams({
    q: publicQuery(query),
    count: "10",
    country: "FI",
    search_lang: "en",
    safesearch: "strict",
    text_decorations: "false",
  }).toString();
  const r = await fetcher(url, {
    redirect: "error",
    signal,
    cache: "no-store",
    headers: { Accept: "application/json", "X-Subscription-Token": key },
  });
  if (!r.ok) {
    await r.body?.cancel();
    throw Error(`WEB_PROVIDER_${r.status}`);
  }
  return JSON.parse(await limitedText(r, 150000, signal));
}
export async function localCloudflareRead(
  url: string,
  token: string,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<WebPage> {
  readableUrl(url);
  if (!token) throw Error("WEB_CONFIG");
  const r = await fetcher("http://127.0.0.1:18793/", {
    method: "POST",
    redirect: "error",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ url }),
  });
  if (!r.ok) {
    await r.body?.cancel();
    throw Error("WEB_FETCH");
  }
  const p = JSON.parse(await limitedText(r, 600000, signal));
  readableUrl(p.url);
  if (
    typeof p.html !== "string" ||
    p.html.length > 500000 ||
    typeof p.retrievedAt !== "string" ||
    !Number.isFinite(Date.parse(p.retrievedAt))
  )
    throw Error("WEB_PAGE");
  return p;
}
// Distinguish applying from merely checking an existing application's status.
const genericTerms = new Set(
  "how can get apply application applications process official instructions guidance finland finnish submit submission online mail steps information please for the and with from".split(
    " ",
  ),
);
export function evidenceTerms(plan: WebPlan) {
  const queryTerms = plan.query.toLowerCase().match(/[a-z]{3,}/g) ?? [];
  const specific = queryTerms.filter((t) => !genericTerms.has(t));
  return [
    ...new Set([
      ...specific,
      ...plan.terms
        .map((t) => t.toLowerCase())
        .filter((t) => !genericTerms.has(t)),
    ]),
  ].slice(0, 8);
}
// Candidate retrieval only: inflection-tolerant Finnish matching does not
// establish any claim. The narrator still needs source-grounded validation.
export function retrievalTermScore(text: string, plan: WebPlan) {
  const normalize = (value: string) =>
    value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const content = normalize(text);
  const finnish = plan.finnishQuery?.match(/[\p{L}]{4,}/gu) ?? [];
  const terms = [
    ...new Set([...evidenceTerms(plan), ...finnish].map(normalize)),
  ];
  return terms.filter(
    (term) =>
      content.includes(term) ||
      (term.length >= 7 && content.includes(term.slice(0, 6))),
  ).length;
}
const actions =
  /\b(apply|application|get|find|submit|request|order|log in|sign in|fill|send|contact|call|visit|complete|obtain)\b/i;
export function relevantExcerpt(html: string, plan: WebPlan): string | null {
  const terms = evidenceTerms(plan);
  const paragraphs = officialSearchPassages(html, true);
  const applying = /apply|application/i.test(plan.query);
  const cardKind = plan.query
    .toLowerCase()
    .match(/\b(kela|tax|identity|residence) card\b/)?.[0];
  const focus = /send application/i.test(plan.query)
    ? /send|post|mail/i
    : /required documents/i.test(plan.query)
      ? /document|attach|enclos/i
      : /fees/i.test(plan.query)
        ? /fee|charge|cost|price/i
        : /renew|lost or stolen/i.test(plan.query)
          ? /renew|lost|stolen|replacement/i
          : /apply online/i.test(plan.query)
            ? /online|omakela|mytax/i
            : null;
  const ranked = paragraphs
    .map((p, index) => ({
      p,
      index,
      score: retrievalTermScore(p, plan),
      focusScore: plan.service && focus?.test(p) ? 20 : 0,
      actionScore:
        applying &&
        /(?:\bapply for\b|\bget your\b|\brequest.{0,35}mytax|\bapply.{0,35}omakela)/i.test(
          p,
        )
          ? 10
          : 0,
    }))
    .filter(
      (x) =>
        (x.score >= Math.min(2, terms.length) || x.focusScore > 0) &&
        (!cardKind || !!plan.service || x.p.toLowerCase().includes(cardKind)) &&
        !/(?:\bto|\bfollowing|:)$/i.test(x.p.trim()) &&
        !/^(?:meet the other requirements|and |or )/i.test(x.p.trim()) &&
        (!plan.action || actions.test(x.p) || x.focusScore > 0) &&
        !(
          /apply|application/i.test(plan.query) &&
          /after.{0,35}(received|submitted)|made a decision|processed your application|processing will|start processing/i.test(
            x.p,
          )
        ),
    )
    .sort(
      (a, b) =>
        b.focusScore - a.focusScore ||
        b.actionScore - a.actionScore ||
        b.score - a.score ||
        a.index - b.index,
    );
  return ranked[0]?.p ?? null;
}
export function boundedPassageContext(html: string, quote: string): string[] {
  const passages = officialSearchPassages(html, true);
  const index = passages.indexOf(quote);
  if (index < 0) return [quote];
  return [
    ...new Set([quote, ...passages.slice(Math.max(0, index - 1), index + 5)]),
  ].slice(0, 6);
}
export async function runWebSearch(
  plan: WebPlan,
  parent: AbortSignal,
  deps: WebDependencies,
  retrievalMs = 10000,
): Promise<WebEvidence[]> {
  // Keep time for grounded narration within the request's existing deadline.
  // A retrieval deadline preserves completed evidence; user cancellation does not.
  const deadline = AbortSignal.timeout(
    Math.min(30000, Math.max(1, retrievalMs)),
  );
  const signal = AbortSignal.any([parent, deadline]);
  const evidence: WebEvidence[] = [];
  const visited = new Set<string>();
  const terms = evidenceTerms(plan);
  const references: WebEvidence[] = [];
  const unavailable: WebEvidence[] = [];
  const matchesAuthority = (url: string, alternative = false) =>
    (alternative && new URL(url).hostname === "www.suomi.fi") ||
    !plan.authority ||
    plan.authority === "any" ||
    new URL(url).hostname.replace(/^www\./, "") === `${plan.authority}.fi`;
  // Two search attempts maximum; three page reads TOTAL, including failed reads.
  try {
    for (let attempt = 0; attempt < 2 && visited.size < 3; attempt++) {
      signal.throwIfAborted();
      const cached =
        attempt === 0 && deps.cached ? await deps.cached(plan, signal) : [];
      if (!cached.length) await deps.reserve();
      const query =
        attempt === 0
          ? plan.query
          : plan.finnishQuery && plan.finnishQuery !== plan.query
            ? publicQuery(plan.finnishQuery)
            : publicQuery(
                `${plan.authority && plan.authority !== "any" ? plan.authority : "Suomi.fi"} ${plan.terms.join(" ")} official guidance`.slice(
                  0,
                  160,
                ),
              );
      const hits = cached.length
        ? cached
        : officialHits(await deps.search(query, signal), true);
      for (const hit of hits) {
        if (
          sourcePolicy(hit.url).mode === "link" &&
          references.length < 2 &&
          !references.some((r) => r.url === hit.url) &&
          terms.some((t) => (hit.title + hit.url).toLowerCase().includes(t))
        )
          references.push({
            ...hit,
            quote: null,
            sourceUpdatedAt: null,
            retrievedAt: new Date().toISOString(),
          });
      }
      const ranked = hits
        .filter((h) => sourcePolicy(h.url).mode !== "link")
        .filter(
          (h) => matchesAuthority(h.url, attempt > 0) && !visited.has(h.url),
        )
        .filter(
          (h) =>
            cached.length > 0 ||
            !plan.service ||
            (h.title + " " + new URL(h.url).pathname.replace(/-/g, " "))
              .toLowerCase()
              .includes(plan.service.toLowerCase()),
        )
        .map((h, index) => ({
          h,
          index,
          score: cached.length
            ? hits.length - index
            : retrievalTermScore(h.title + " " + new URL(h.url).pathname, plan),
        }))
        .filter((x) => x.score > 0)
        .sort(
          (a, b) =>
            Number(sourcePolicy(b.h.url).kind === "official") -
              Number(sourcePolicy(a.h.url).kind === "official") ||
            b.score - a.score ||
            a.index - b.index,
        );
      for (const { h } of ranked) {
        if (visited.size >= (attempt === 0 ? 2 : 3)) break;
        signal.throwIfAborted();
        visited.add(h.url);
        try {
          const page = await deps.read(h.url, signal);
          const url = officialUrl(page.url).href;
          if (
            !matchesAuthority(url, attempt > 0) ||
            evidence.some((e) => e.url === url)
          )
            continue;
          // Saved passages were selected semantically and verified against a stored fingerprint.
          // Requiring English word overlap again would discard valid Finnish/Swedish evidence.
          const savedQuote = page.savedPassages?.[0]
            ?.split("\n")
            .slice(1)
            .join("\n")
            .trim();
          const quote = savedQuote
            ? savedQuote.slice(0, 1200)
            : relevantExcerpt(page.html, plan);
          const sections =
            page.savedPassages ??
            guidanceContext(page.html, evidenceTerms(plan), plan.query);
          // A fetched official link without supporting evidence is not an answer.
          if (quote)
            evidence.push({
              url,
              title: url === h.url ? h.title : new URL(url).hostname,
              quote,
              savedState: page.savedState,
              retrievedAt: page.retrievedAt,
              sourceUpdatedAt: null,
              // Keep nearby conditions with the selected paragraph, rather than asking
              // the narrator to infer requirements from a single isolated sentence.
              passages: sections.length
                ? sections
                : boundedPassageContext(page.html, quote),
            });
          if (!quote)
            unavailable.push({
              url,
              title: h.title,
              quote: null,
              sourceUpdatedAt: null,
              retrievedAt: page.retrievedAt,
              readStatus: "no-passage",
            });
        } catch {
          unavailable.push({
            ...h,
            quote: null,
            sourceUpdatedAt: null,
            retrievedAt: new Date().toISOString(),
            readStatus: "unavailable",
          });
          signal.throwIfAborted();
        }
        if (evidence.length >= 2) break;
        // Preserve a read for a reusable official source instead of spending all
        // reads on quote-only results, which cannot produce the requested narration.
        if (
          attempt === 0 &&
          evidence.length &&
          !evidence.some(
            (e) =>
              sourcePolicy(e.url).kind === "official" &&
              sourcePolicy(e.url).mode === "adapt" &&
              e.savedState !== "stale",
          )
        )
          break;
      }
      if (
        evidence.some(
          (e) =>
            sourcePolicy(e.url).kind === "official" &&
            sourcePolicy(e.url).mode === "adapt" &&
            e.savedState !== "stale",
        )
      )
        break;
    }
  } catch (error) {
    parent.throwIfAborted();
    if (!deadline.aborted) throw error;
  }
  return [
    ...evidence,
    ...(evidence.some((e) => sourcePolicy(e.url).kind === "official")
      ? []
      : unavailable
          .filter(
            (e) => !evidence.length || sourcePolicy(e.url).kind === "official",
          )
          .slice(0, 2)),
    ...references,
  ];
}
