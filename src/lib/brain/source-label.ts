import type { BrainLanguage } from "./answer";
import { sourcePolicy } from "./web-policy";
export const evidenceCopy = {
  en: {
    official: "Official source",
    other: "Non-official source",
    unknown: "Source",
    note: "Answers grounded in official data, with clearly labelled context from other sources when useful.",
  },
  fi: {
    official: "Viranomaislähde",
    other: "Ei viranomaislähde",
    unknown: "Lähde",
    note: "Vastaukset perustuvat virallisiin tietoihin. Muiden lähteiden taustatiedot merkitään selkeästi.",
  },
  sv: {
    official: "Myndighetskälla",
    other: "Inte en myndighetskälla",
    unknown: "Källa",
    note: "Svaren bygger på officiella uppgifter, med tydligt märkt bakgrund från andra källor när det är relevant.",
  },
  ru: {
    official: "Официальный источник",
    other: "Неофициальный источник",
    unknown: "Источник",
    note: "Ответы основаны на официальных данных. Полезная дополнительная информация из других источников явно обозначается.",
  },
} as const;
export function sourceLabel(url: string, language: BrainLanguage) {
  const c = evidenceCopy[language];
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || u.username || u.password || u.port)
      return c.unknown;
    if (["statfin.stat.fi", "en.ilmatieteenlaitos.fi"].includes(u.hostname))
      return c.official;
    return sourcePolicy(url).kind === "official" ? c.official : c.other;
  } catch {
    return c.unknown;
  }
}

export function sourceDateLabel(source: { retrievedAt?: string; sourceUpdatedAt?: string; publishedAt?: string }, language: BrainLanguage) {
  const labels = {
    en: { fetched: "Fetched", updated: "Source updated", published: "Published" },
    fi: { fetched: "Haettu", updated: "Lähde päivitetty", published: "Julkaistu" },
    sv: { fetched: "Hämtad", updated: "Källan uppdaterad", published: "Publicerad" },
    ru: { fetched: "Загружено", updated: "Источник обновлён", published: "Опубликовано" },
  }[language];
  const dated = (label: string, value?: string) => {
    if (!value || !Number.isFinite(Date.parse(value))) return "";
    return label + ": " + new Intl.DateTimeFormat(language, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value));
  };
  return [dated(labels.fetched, source.retrievedAt), dated(labels.updated, source.sourceUpdatedAt),
    !source.sourceUpdatedAt ? dated(labels.published, source.publishedAt) : ""].filter(Boolean).join(" · ");
}
