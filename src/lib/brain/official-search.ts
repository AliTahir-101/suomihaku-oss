import {
  officialSearchConfig,
  officialSearchEndpoint,
  officialSearchPageUrl,
  officialSearchRequestHeaders,
} from "./official-search-config";
import {
  officialSearchHits,
  officialSearchLanguage,
  officialSearchQuery,
  type OfficialSearchTopic,
  type OfficialSearchHit,
} from "./official-search-contract";
import {
  officialSearchPassages,
  officialSearchExcerpt,
} from "./official-search-content";
import type { BrainLanguage } from "./answer";

export type OfficialSearchEvidence = OfficialSearchHit & {
  quote: string | null;
  retrievedAt: string;
};

export function createOfficialSearchTransport(
  fetcher: typeof fetch = fetch,
  spacing = 1100,
  cap = 40,
  env: Record<string, string | undefined> = process.env,
) {
  let busy = false,
    last = 0,
    day = "",
    used = 0;
  return async (url: URL, api: boolean, signal: AbortSignal) => {
    const cfg = officialSearchConfig(env);
    if (!cfg) throw Error("OFFICIAL_SEARCH_DISABLED");
    if (busy) throw Error("OFFICIAL_SEARCH_BUSY");
    busy = true;
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(12000)]);
    try {
      let target = api
        ? officialSearchEndpoint(cfg)
        : officialSearchPageUrl(url.href, env);
      if (api) target = new URL(url.href);
      for (let hop = 0; hop < 2; hop++) {
        const today = new Date().toISOString().slice(0, 10);
        if (day !== today) {
          day = today;
          used = 0;
        }
        if (used >= cap) throw Error("OFFICIAL_SEARCH_BUDGET");
        const wait = Math.max(0, last + spacing - Date.now());
        if (wait)
          await new Promise<void>((resolve) => setTimeout(resolve, wait));
        deadline.throwIfAborted();
        used++;
        last = Date.now();
        const headers = api
          ? officialSearchRequestHeaders(cfg)
          : { Accept: "text/html" };
        const r = await fetcher(target, {
          signal: deadline,
          redirect: "manual",
          cache: "no-store",
          headers,
        });
        if ([301, 302, 303, 307, 308].includes(r.status)) {
          const location = r.headers.get("location");
          await r.body?.cancel();
          if (!location || hop > 0) throw Error("OFFICIAL_SEARCH_REDIRECT");
          if (/\\|[\u0000-\u0020]/.test(location)) throw Error("OFFICIAL_SEARCH_URL");
          const next = new URL(location, target);
          target = api ? next : officialSearchPageUrl(next.href, env);
          if (api && target.search !== url.search)
            throw Error("OFFICIAL_SEARCH_REDIRECT");
          continue;
        }
        if (
          !r.ok ||
          !(r.headers.get("content-type") ?? "").includes(
            api ? "application/json" : "text/html",
          )
        ) {
          await r.body?.cancel();
          throw Error("OFFICIAL_SEARCH_RESPONSE");
        }
        if (!r.body) throw Error("OFFICIAL_SEARCH_RESPONSE");
        const reader = r.body.getReader(),
          chunks: Uint8Array[] = [];
        let size = 0;
        try {
          while (true) {
            deadline.throwIfAborted();
            const { done, value } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > 500000) throw Error("OFFICIAL_SEARCH_BYTES");
            chunks.push(value);
          }
        } finally {
          await reader.cancel().catch(() => {});
        }
        return {
          text: Buffer.concat(chunks).toString("utf8"),
          url: target.href,
        };
      }
      throw Error("OFFICIAL_SEARCH_REDIRECT");
    } finally {
      busy = false;
    }
  };
}

const transport = createOfficialSearchTransport();

export async function searchOfficial(
  topic: OfficialSearchTopic,
  language: BrainLanguage,
  signal: AbortSignal,
  read = transport,
  intent: "action" | "definition" = "definition",
  env: Record<string, string | undefined> = process.env,
): Promise<OfficialSearchEvidence[]> {
  const cfg = officialSearchConfig(env);
  if (!cfg) throw Error("OFFICIAL_SEARCH_DISABLED");
  const sourceLanguage = officialSearchLanguage(language);
  const query = officialSearchQuery(topic, sourceLanguage);
  const url = officialSearchEndpoint(cfg);
  url.search = new URLSearchParams({
    [cfg.queryParam]: query,
    [cfg.languageParam]: sourceLanguage,
    [cfg.pageParam]: "1",
    [cfg.pageSizeParam]: cfg.pageSize,
  }).toString();
  const result = await read(url, true, signal);
  const candidates = officialSearchHits(
    JSON.parse(result.text),
    sourceLanguage,
    env,
    cfg,
  );
  const exact = candidates.filter(
    (h) => h.title.toLowerCase() === query.toLowerCase(),
  );
  const hits = (exact.length ? exact : candidates).slice(0, 2);
  const evidence: OfficialSearchEvidence[] = [];
  for (const hit of hits) {
    let quote: string | null = null;
    try {
      const page = await read(officialSearchPageUrl(hit.url, env), false, signal);
      if (page.url === hit.url)
        quote = officialSearchExcerpt(
          officialSearchPassages(page.text),
          query,
          intent,
        );
    } catch {
      signal.throwIfAborted();
    }
    evidence.push({ ...hit, quote, retrievedAt: new Date().toISOString() });
  }
  return evidence;
}
