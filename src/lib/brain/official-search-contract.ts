import type { BrainLanguage } from "./answer";
import {
  officialSearchConfig,
  officialSearchPageUrl,
  type OfficialSearchConfig,
} from "./official-search-config";

export const officialSearchTopics = {
  card: ["tax card", "verokortti", "skattekort"],
  returns: ["tax return", "veroilmoitus", "skattedeklaration"],
  refund: ["tax refund", "veronpalautus", "skatteåterbäring"],
  household: [
    "tax credit household expenses",
    "kotitalousvähennys",
    "hushållsavdrag",
  ],
  number: ["tax number", "veronumero", "skattenummer"],
  vat: ["value added tax", "arvonlisävero", "mervärdesskatt"],
  prepayment: ["tax prepayment", "ennakkovero", "förskottsskatt"],
  moving: [
    "arriving Finland work taxation",
    "Suomeen töihin verotus",
    "arbeta Finland beskattning",
  ],
  contact: [
    "tax customer service",
    "verotus asiakaspalvelu",
    "beskattning kundservice",
  ],
} as const;

export type OfficialSearchTopic = keyof typeof officialSearchTopics;
export type OfficialSearchLanguage = "en" | "fi" | "sv";

export function officialSearchLanguage(
  language: BrainLanguage,
): OfficialSearchLanguage {
  return language === "ru" ? "en" : language;
}

export function officialSearchQuery(
  topic: OfficialSearchTopic,
  language: OfficialSearchLanguage,
) {
  if (!Object.hasOwn(officialSearchTopics, topic))
    throw Error("OFFICIAL_SEARCH_TOPIC");
  return officialSearchTopics[topic][["en", "fi", "sv"].indexOf(language)];
}

export function officialSearchDate(
  value: unknown,
  language: OfficialSearchLanguage,
): string | null {
  if (typeof value !== "string") return null;
  let year: number, month: number, day: number;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const fi = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(value);
  const en = language === "en" && /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (iso) [, year, month, day] = iso.map(Number);
  else if (fi) [, day, month, year] = fi.map(Number);
  else if (en) [, month, day, year] = en.map(Number);
  else return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
    ? d.toISOString().slice(0, 10)
    : null;
}

export type OfficialSearchHit = {
  id: string;
  title: string;
  url: string;
  date: string | null;
};

export function officialSearchHits(
  raw: unknown,
  language: OfficialSearchLanguage,
  env: Record<string, string | undefined> = process.env,
  cfg: OfficialSearchConfig | null = officialSearchConfig(env),
): OfficialSearchHit[] {
  if (!cfg) throw Error("OFFICIAL_SEARCH_DISABLED");
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object" && Array.isArray((raw as { results?: unknown }).results)
      ? (raw as { results: unknown[] }).results
      : null;
  if (!list) throw Error("OFFICIAL_SEARCH_SCHEMA");
  if (list.length > 50) throw Error("OFFICIAL_SEARCH_SCHEMA");
  const seen = new Set<string>();
  return list
    .flatMap((item, index) => {
      if (!item || typeof item !== "object") return [];
      const h = item as Record<string, unknown>;
      if (typeof h.title !== "string" || h.title.length > 300) return [];
      if (typeof h.url !== "string") return [];
      try {
        const u = officialSearchPageUrl(h.url, env);
        if (language !== "fi" && !u.pathname.startsWith(`/${language}/`))
          return [];
        if (language === "fi" && /^\/(en|sv)\//.test(u.pathname)) return [];
        if (seen.has(u.href)) return [];
        seen.add(u.href);
        const id =
          typeof h.id === "string" || typeof h.id === "number"
            ? String(h.id)
            : String(index + 1);
        return [
          {
            id,
            title: h.title,
            url: u.href,
            date: officialSearchDate(h.date, language),
          },
        ];
      } catch {
        return [];
      }
    })
    .slice(0, 3);
}
