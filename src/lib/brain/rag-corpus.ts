import { toolDataContext } from "./data-context";
import { passages } from "./knowledge";
import { brainCatalogue } from "./catalogue";
import type { RagDocument } from "./rag";
const weatherLabels = {
  en: "Recorded weather: annual rainfall, temperature, cold and frost days.",
  fi: "Havaittu sää: vuotuinen sademäärä, lämpötila, kylmyys ja pakkaspäivät.",
  sv: "Observerat väder: årlig nederbörd, temperatur, kyla och frostdagar.",
  ru: "Наблюдаемая погода: годовое количество осадков, температура, холод и морозные дни.",
};
export const reviewedRagCorpus: RagDocument[] = Object.entries(
  passages,
).flatMap(([topic, languages]) =>
  Object.entries(languages).map(([language, text]) => ({
    id: `${topic}:${language}`,
    version: "editorial-definitions-2026-10-16.3",
    title: topic,
    text:
      (topic === "weather-definition"
        ? weatherLabels[language as keyof typeof weatherLabels] + " "
        : "") +
      text +
      "\n" +
      JSON.stringify(
        toolDataContext(
          topic === "population-definition"
            ? "compare_population"
            : "compare_weather",
        ),
      ),
    language: language as RagDocument["language"],
    topic,
    url: brainCatalogue.tools[
      topic === "population-definition"
        ? "compare_population"
        : "compare_weather"
    ].source,
    publisher: "Suomihaku",
    authority: "editorial",
    approved: true,
    use: "full",
    reviewedAt: "2026-10-16T00:00:00Z",
    reviewDue: "2027-01-16T00:00:00Z",
  })),
);

// Method context only; numeric answers must come from the current database tool.
for (const [language, title] of Object.entries({
  en: "Migration rankings: countries people moved from to Finland",
  fi: "Maahanmuutto: lähtömaat ja Suomeen muuttaneiden määrät",
  sv: "Invandring: länder som människor flyttade från till Finland",
  ru: "Иммиграция: из каких стран переезжают в Финляндию",
})) reviewedRagCorpus.push({
  id: `migration-ranking:${language}`, version: "migration-method-2026-10-18.1",
  title, language: language as RagDocument["language"], topic: "migration-ranking",
  text: `${title}. Use migration-ranking with areas=[], year=latest or explicit YYYY, detail=top:N or bottom:N (1–20). No municipality is needed. The database resolves latest to a published year; report that year. Previous-year follow-ups use the last returned year, not today's year. These are moves to Finland by previous country of residence, not nationality, country of birth or unique people. Returning Finnish citizens are included. Read only published brain.statistics rows with area_code, age_code and language_code SSS and measure_code muutl-vm41. Exclude aggregate and unknown countries. Sort observed non-null value::numeric, with country_code as deterministic tie-breaker. Missing values are not zero. Preserve source version and dates.`,
  url: "https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__muutl/11a9.px/",
  publisher: "Suomihaku", authority: "editorial", approved: true, use: "full",
  reviewedAt: "2026-10-18T00:00:00Z", reviewDue: "2027-01-18T00:00:00Z",
});
