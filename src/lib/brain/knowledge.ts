import type { BrainLanguage } from "./answer";
import type { ChatResult } from "./chat-result";
import { brainCatalogue } from "./catalogue";
export type KnowledgeTopic = "population-definition" | "weather-definition";
// Reviewed editorial summaries of source definitions. Never embed database rows,
// auth tables, user questions or provider payloads in this context collection.
export const passages = {
  "population-definition": {
    en: "Population is the number of registered residents at the end of the selected year, not the number of people who arrived that year. Net population change is the difference between two year-end counts; growth expresses that difference as a percentage of the previous count. Missing or withheld figures are not zero. Comparisons require compatible geographical classifications.",
    fi: "Väkiluku tarkoittaa rekisteröityjen asukkaiden määrää valitun vuoden lopussa, ei vuoden aikana saapuneiden määrää. Väestön nettomuutos on kahden vuoden lopun väkilukujen erotus; kasvu ilmaisee erotuksen prosentteina edellisen vuoden väkiluvusta. Puuttuva tai salattu luku ei ole nolla. Vertailu edellyttää yhteensopivaa alueluokitusta.",
    sv: "Folkmängden är antalet registrerade invånare vid slutet av det valda året, inte antalet som anlände under året. Nettoförändringen är skillnaden mellan två årsslut; tillväxten uttrycker skillnaden i procent av föregående års folkmängd. Saknade eller sekretessbelagda uppgifter är inte noll. Jämförelser kräver förenliga områdesindelningar.",
    ru: "Численность населения — это число зарегистрированных жителей на конец выбранного года, а не число прибывших за год. Изменение населения — разница между показателями на конец двух лет; рост выражает эту разницу в процентах от предыдущего значения. Отсутствующие или скрытые данные не равны нулю. Для сравнения нужна совместимая классификация территорий.",
  },
  "weather-definition": {
    en: "Recorded weather describes observations at a representative station, not a forecast or an average across the entire municipality. A frost day has a recorded daily minimum below 0°C. Snow depth is not snowfall. Missing observations do not mean dry or frost-free days. Year-to-year changes require the same station and matching periods with complete coverage for the measure; incomplete years must be identified as year-to-date.",
    fi: "Havaittu sää perustuu edustavan sääaseman havaintoihin, ei ennusteeseen tai koko kunnan keskiarvoon. Pakkaspäivänä vuorokauden havaittu alin lämpötila on alle 0 °C. Lumen syvyys ei tarkoita lumisadetta. Puuttuva havainto ei tarkoita kuivaa tai pakkasetonta päivää. Vuosimuutokset edellyttävät samaa asemaa, vastaavia ajanjaksoja ja mittarin kattavia havaintoja; keskeneräinen vuosi on merkittävä vuoden alusta kertyneeksi tiedoksi.",
    sv: "Observerat väder bygger på mätningar vid en representativ station, inte en prognos eller ett medelvärde för hela kommunen. En frostdag har en uppmätt dygnsminimitemperatur under 0 °C. Snödjup är inte snöfall. Saknade observationer betyder inte torra eller frostfria dagar. Årsförändringar kräver samma station, motsvarande perioder och fullständig täckning för måttet; ofullständiga år måste anges som hittills under året.",
    ru: "Наблюдаемая погода — это измерения на репрезентативной станции, а не прогноз или среднее по всему муниципалитету. Морозный день означает, что наблюдаемый суточный минимум был ниже 0 °C. Глубина снега не означает количество выпавшего снега. Пропуск наблюдения не означает сухой день или отсутствие мороза. Сравнение лет требует одной станции, совпадающих периодов и полной обеспеченности наблюдениями для показателя; неполный год должен быть явно обозначен.",
  },
} as const;
const labels = { en: "How to read these figures", fi: "Näin tulkitset lukuja", sv: "Så tolkar du uppgifterna", ru: "Как понимать эти данные" };
const attribution = { en: "Suomihaku’s explanation, based on the linked official source.", fi: "Suomihaku selittää tiedot linkitetyn virallisen lähteen pohjalta.", sv: "Suomihakus förklaring, baserad på den länkade officiella källan.", ru: "Объяснение Suomihaku на основе официального источника по ссылке." };
export function retrieveKnowledge(topic: KnowledgeTopic, language: BrainLanguage, now = new Date()): ChatResult {
  if (!Object.hasOwn(passages, topic) || !Object.hasOwn(labels, language)) throw Error("INVALID_KNOWLEDGE_SELECTION");
  if (!Number.isFinite(now.getTime()) || now >= new Date("2027-01-16T00:00:00Z")) throw Error("KNOWLEDGE_REVIEW_DUE");
  const tool = topic === "population-definition" ? "compare_population" : "compare_weather";
  return { markdown: `## ${labels[language]}\n\n${passages[topic][language]} [1](#source-1)\n\n${attribution[language]}`, sources: [{ url: brainCatalogue.tools[tool].source, version: "editorial-definitions-2026-10-16.1", period: "Definition / method" }] };
}
