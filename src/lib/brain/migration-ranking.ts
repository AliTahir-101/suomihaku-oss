import type { Client } from "pg";
import type { BrainLanguage } from "./answer";
import type { ChatResult } from "./chat-result";
import { publicSelection, type PublicSelection } from "./public-chat-contract";
import { publicDatasets } from "./public-read";
import { rankedCountries } from "../statistics/origins";
const countries = rankedCountries("arrivals");
export function migrationRankingPlan(raw: unknown) {
  const p = publicSelection(raw as Record<string, unknown>);
  if (p.topic !== "migration-ranking") throw Error("PLAN");
  const [order, size] = p.detail.split(":");
  return {
    selection: p,
    limit: Number(size),
    direction: order === "top" ? "DESC" : "ASC",
    datasets: Object.keys(publicDatasets).filter((k) =>
      k.startsWith("origins-arrivals-"),
    ),
    countries: countries.map((c) => c.code),
  };
}
const copy = {
  en: {
    title: "Moves to Finland by previous country of residence",
    country: "Previous country of residence",
    count: "Moves",
    note: "These are moves during the stated year, not unique people, nationality or country of birth. Returning Finnish citizens are included; a person can be counted more than once. Aggregates and unknown countries are excluded. Only published observed values are ranked; missing or withheld values are not zero. Ties are ordered by country code.",
    missing: "No published observations are available for this selection.",
    excluded: "Country categories with missing or withheld values",
    names: "Country names follow the source's English classification.",
  },
  fi: {
    title: "Muutot Suomeen edellisen asuinmaan mukaan",
    country: "Edellinen asuinmaa",
    count: "Muutot",
    note: "Luvut kuvaavat vuoden aikana tapahtuneita muuttoja, eivät eri henkilöiden määrää, kansalaisuutta tai syntymämaata. Mukana ovat myös Suomeen palaavat Suomen kansalaiset. Sama henkilö voi sisältyä lukuihin useammin kuin kerran. Yhteensä-luokat ja tuntemattomat maat on jätetty pois. Vain julkaistut havaitut arvot on järjestetty; puuttuva tai salattu tieto ei ole nolla. Tasatilanteessa järjestys määräytyy maakoodin mukaan.",
    missing: "Valinnalle ei ole julkaistuja havaintoja.",
    excluded: "Maaluokkia, joiden tieto puuttuu tai on salattu",
    names: "Maiden nimet ovat lähteen englanninkielisen luokituksen mukaisia.",
  },
  sv: {
    title: "Flyttningar till Finland efter tidigare bosättningsland",
    country: "Tidigare bosättningsland",
    count: "Flyttningar",
    note: "Siffrorna avser flyttningar under året, inte unika personer, medborgarskap eller födelseland. Återvändande finländska medborgare ingår; samma person kan räknas flera gånger. Summor och okända länder ingår inte. Endast publicerade observerade värden rangordnas; saknade eller sekretessbelagda uppgifter är inte noll. Vid lika värden avgör landskoden ordningen.",
    missing: "Det finns inga publicerade observationer för detta urval.",
    excluded: "Landskategorier med saknade eller sekretessbelagda värden",
    names: "Landsnamnen följer källans engelska klassificering.",
  },
  ru: {
    title: "Переезды в Финляндию по предыдущей стране проживания",
    country: "Предыдущая страна проживания",
    count: "Переезды",
    note: "Это число переездов за указанный год, а не уникальных людей, гражданство или страна рождения. Включены возвращающиеся граждане Финляндии; один человек может учитываться несколько раз. Итоговые категории и неизвестные страны исключены. Ранжируются только опубликованные наблюдаемые значения; отсутствующие или скрытые значения не считаются нулём. При равенстве значений порядок определяется кодом страны.",
    missing: "Для этого выбора нет опубликованных наблюдений.",
    excluded: "Категории стран с отсутствующими или скрытыми значениями",
    names: "Названия стран приведены по английской классификации источника.",
  },
};
export async function migrationRankingAnswer(
  db: Pick<Client, "query">,
  raw: PublicSelection,
  language: BrainLanguage,
): Promise<ChatResult> {
  const plan = migrationRankingPlan(raw),
    c = copy[language];
  const latest = await db.query(
    `SELECT dataset_key,period,source_url,version_id,source_updated_at,retrieved_at FROM brain.statistics WHERE dataset_key=ANY($1::text[]) AND area_code='SSS' AND age_code='SSS' AND language_code='SSS' AND measure_code='muutl-vm41' AND ($2='latest' OR period=$2) ORDER BY period DESC,dataset_key LIMIT 1`,
    [plan.datasets, plan.selection.year],
  );
  const source = latest.rows[0];
  if (!source) return { markdown: c.missing, sources: [] };
  const result = await db.query(
    `WITH eligible AS (SELECT country_code,value,status,$5::int - count(*) FILTER (WHERE status='observed' AND value IS NOT NULL) OVER () AS missing FROM brain.statistics WHERE dataset_key=$1 AND period=$2 AND area_code='SSS' AND age_code='SSS' AND language_code='SSS' AND measure_code='muutl-vm41' AND country_code=ANY($3::text[])) SELECT country_code,value,missing FROM eligible WHERE status='observed' AND value IS NOT NULL ORDER BY value::numeric ${plan.direction},country_code ASC LIMIT $4`,
    [
      source.dataset_key,
      source.period,
      plan.countries,
      plan.limit,
      plan.countries.length,
    ],
  );
  const format = new Intl.NumberFormat(language);
  const rows = result.rows.map(
    (r) =>
      `| ${countries.find((c) => c.code === r.country_code)!.label.replace(/\|/g, "\\|")} | ${format.format(Number(r.value))} |`,
  );
  return {
    markdown: `## ${c.title} · ${source.period} [1](#source-1)\n\n${c.note}\n\n${rows.length ? `| ${c.country} | ${c.count} |\n| --- | ---: |\n${rows.join("\n")}` : c.missing}\n\n${c.excluded}: ${result.rows[0]?.missing ?? "—"}. ${c.names}`,
    sources: [
      {
        url: source.source_url,
        period: source.period,
        version: source.version_id,
        sourceUpdatedAt: new Date(source.source_updated_at).toISOString(),
        retrievedAt: new Date(source.retrieved_at).toISOString(),
      },
    ],
    memory: {
      version: 1,
      summary: "",
      selections: [{ ...plan.selection, year: source.period }],
    },
  };
}
