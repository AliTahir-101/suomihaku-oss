import { municipalSources, municipalityForUrl } from "./ingestion/municipal-sources";
import { officialSearchSiteEntries } from "./official-search-sites";
// Owner approved Kela/Suomi.fi attributed explanations 2026-10-17.
// Reviewed national seeds only. A .fi suffix is not evidence of authority.
export const officialSites: Record<string, {publisher:string;mode:"adapt"|"quote";license?:string|null}> = {
  ...Object.fromEntries(municipalSources.flatMap(s => s.hosts.map(h => [h, {publisher:s.name, mode:s.mode, license:s.license}]))),
  // Reviewed provider identity: https://www.hyvaks.fi/sairaala-nova (18 October 2026).
  // Source registration is not a blanket adaptation licence; retain quote/link mode.
  "www.hyvaks.fi": {publisher:"Wellbeing Services County of Central Finland", mode:"quote"},
  "hyvaks.fi": {publisher:"Wellbeing Services County of Central Finland", mode:"quote"},
  // InfoFinland text reuse under CC BY 4.0, reviewed with the moving journey.
  "infofinland.fi": { publisher: "InfoFinland", mode: "adapt" },
  "www.infofinland.fi": { publisher: "InfoFinland", mode: "adapt" },
  "etk.fi": { publisher: "Finnish Centre for Pensions", mode: "quote" },
  "www.etk.fi": { publisher: "Finnish Centre for Pensions", mode: "quote" },
  "www.kela.fi": { publisher: "Kela", mode: "adapt" },
  "kela.fi": { publisher: "Kela", mode: "adapt" },
  // Owner authorized public collection/indexing 2026-10-24; not a publisher licence or reply.
  "migri.fi": { publisher: "Finnish Immigration Service", mode: "adapt" },
  "www.migri.fi": { publisher: "Finnish Immigration Service", mode: "adapt" },
  "dvv.fi": {
    publisher: "Digital and Population Data Services Agency",
    mode: "quote",
  },
  "www.dvv.fi": {
    publisher: "Digital and Population Data Services Agency",
    mode: "quote",
  },
  "www.suomi.fi": { publisher: "Suomi.fi", mode: "adapt" },
  "poliisi.fi": { publisher: "Police of Finland", mode: "quote" },
  "www.poliisi.fi": { publisher: "Police of Finland", mode: "quote" },
} as const;

export function allOfficialSites(env: Record<string, string | undefined> = process.env) {
  return { ...officialSites, ...officialSearchSiteEntries(env) };
}
// Reviewed secondary sources; never described as government authority.
export const secondarySites = {
  "en.wikipedia.org": {
    publisher: "Wikipedia contributors",
    mode: "adapt",
    kind: "encyclopedia",
    license: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  "fi.wikipedia.org": {
    publisher: "Wikipedia contributors",
    mode: "adapt",
    kind: "encyclopedia",
    license: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  "sv.wikipedia.org": {
    publisher: "Wikipedia contributors",
    mode: "adapt",
    kind: "encyclopedia",
    license: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  "ru.wikipedia.org": {
    publisher: "Wikipedia contributors",
    mode: "adapt",
    kind: "encyclopedia",
    license: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  "yle.fi": { publisher: "Yle", mode: "link", kind: "news", license: null },
  "www.redcross.fi": {
    publisher: "Finnish Red Cross",
    mode: "link",
    kind: "ngo",
    license: null,
  },
} as const;
export function sourcePolicy(value: string) {
  const host = approvedUrl(value).hostname;
  if (Object.hasOwn(allOfficialSites(), host))
    return {
      ...allOfficialSites()[host],
      kind: "official" as const,
      ...(municipalityForUrl(value) ? {municipalityCode:municipalityForUrl(value)!.municipalityCode,ptvOrganizationId:municipalityForUrl(value)!.ptvOrganizationId,policyUrl:municipalityForUrl(value)!.policyUrl} : {}),
      license: allOfficialSites()[host].license ?? null,
    };
  return secondarySites[host as keyof typeof secondarySites];
}
export function officialUrl(value: string): URL {
  const u = approvedUrl(value);
  if (!Object.hasOwn(allOfficialSites(), u.hostname)) throw Error("WEB_URL");
  return u;
}
export function readableUrl(value: string): URL {
  const u = approvedUrl(value);
  if (sourcePolicy(value).mode === "link") throw Error("WEB_SOURCE_LINK_ONLY");
  return u;
}
export function approvedUrl(value: string): URL {
  if (value.length > 1500 || /[\s\\]|%(?:2e|2f|5c|00|25)/i.test(value))
    throw Error("WEB_URL");
  const u = new URL(value);
  if (
    u.protocol !== "https:" ||
    (!Object.hasOwn(allOfficialSites(), u.hostname) &&
      !Object.hasOwn(secondarySites, u.hostname)) ||
    u.port ||
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    /\.(pdf|zip|xml|json|exe)$/i.test(u.pathname) ||
    /(?:^|\/)(?:api|login|signin|auth|oauth|logout|search|haku|sok|documents)(?:\/|$)/i.test(
      u.pathname,
    )
  )
    throw Error("WEB_URL");
  if (
    u.hostname.endsWith(".wikipedia.org") &&
    (!u.pathname.startsWith("/wiki/") ||
      /[:%]/.test(u.pathname.replace(/%[89a-f][0-9a-f]/gi, "")))
  ) {
    // Article namespace only; reject special pages and encoded delimiters.
    const path = decodeURIComponent(u.pathname);
    if (!path.startsWith("/wiki/") || /[:?#]/.test(path))
      throw Error("WEB_URL");
  }
  return u;
}
export function publisher(url: string) {
  return sourcePolicy(url).publisher;
}
export type WebHit = { url: string; title: string };
export function officialHits(raw: unknown, includeSecondary = false): WebHit[] {
  const results = (raw as { web?: { results?: unknown[] } })?.web?.results;
  if (!Array.isArray(results)) throw Error("WEB_SEARCH_SCHEMA");
  const seen = new Set<string>();
  return results.slice(0, 10).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const h = item as Record<string, unknown>;
    if (
      typeof h.url !== "string" ||
      typeof h.title !== "string" ||
      h.title.length > 300
    )
      return [];
    try {
      const u = includeSecondary ? approvedUrl(h.url) : officialUrl(h.url);
      if (seen.has(u.href)) return [];
      seen.add(u.href);
      return [{ url: u.href, title: h.title }];
    } catch {
      return [];
    }
  });
}
export function webEnabled(
  env: Record<string, string | undefined>,
  admin: boolean,
) {
  return (
    admin &&
    env.APP_ENV === "local" &&
    env.BRAIN_PREVIEW_ENABLED === "true" &&
    env.BRAIN_CHAT_PROVIDER === "ollama" &&
    env.BRAIN_WEB_ENABLED === "true"
  );
}
export function publicQuery(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.length < 3 ||
    value.length > 160 ||
    /[\d@:/\\<>\[\]{}"`=]|\b(?:password|token|secret)\b/iu.test(value)
  )
    throw Error("WEB_QUERY");
  return value.replace(/\s+/g, " ").trim();
}
export async function limitedText(
  r: Pick<Response, "body">,
  limit: number,
  signal: AbortSignal,
) {
  if (!r.body) throw Error("WEB_BODY");
  const reader = r.body.getReader();
  const decoder = new TextDecoder();
  let text = "",
    bytes = 0;
  try {
    while (true) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > limit) throw Error("WEB_BYTES");
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    await reader.cancel().catch(() => {});
  }
}
