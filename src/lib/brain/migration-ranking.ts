import {
  annualChangeProjection,
  annualRankingColumn,
} from "./annual-comparison";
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
    change: "Change",
    percent: "Change (%)",
    baseline: "Compared with",
    comparisonNote:
      "Change is current year minus previous year; percentage change divides that difference by the previous year. — means a missing or withheld observation, an incompatible series, or an undefined percentage when the baseline is zero. Change-based rankings exclude rows without a calculable comparison.",
    rankedBy: "Ranked by",
    title: "Moves to Finland by previous country of residence",
    country: "Previous country of residence",
    count: "Moves",
    note: "These are moves during the stated year, not unique people, nationality or country of birth. Returning Finnish citizens are included; a person can be counted more than once. Aggregates and unknown countries are excluded. Only published observed values are ranked; missing or withheld values are not zero. Ties are ordered by country code.",
    missing: "No published observations are available for this selection.",
    excluded: "Country categories with missing or withheld values",
    names: "Country names follow the source's English classification.",
  },
  fi: {
    change: "Muutos",
    percent: "Muutos (%)",
    baseline: "Vertailuvuosi",
    comparisonNote:
      "Muutos on nykyisen ja edellisen vuoden lukujen erotus. Prosenttimuutos lasketaan jakamalla erotus edellisen vuoden luvulla. — tarkoittaa puuttuvaa tai salattua havaintoa, vertailukelvotonta sarjaa tai määrittelemätöntä prosenttimuutosta, kun vertailuluku on nolla. Muutoksen mukaan järjestettäessä mukana ovat vain maat, joiden muutos voidaan laskea.",
    rankedBy: "Järjestysperuste",
    title: "Muutot Suomeen edellisen asuinmaan mukaan",
    country: "Edellinen asuinmaa",
    count: "Muutot",
    note: "Luvut kuvaavat vuoden aikana tapahtuneita muuttoja, eivät eri henkilöiden määrää, kansalaisuutta tai syntymämaata. Mukana ovat myös Suomeen palaavat Suomen kansalaiset. Sama henkilö voi sisältyä lukuihin useammin kuin kerran. Yhteensä-luokat ja tuntemattomat maat on jätetty pois. Vain julkaistut havaitut arvot on järjestetty; puuttuva tai salattu tieto ei ole nolla. Tasatilanteessa järjestys määräytyy maakoodin mukaan.",
    missing: "Valinnalle ei ole julkaistuja havaintoja.",
    excluded: "Maaluokkia, joiden tieto puuttuu tai on salattu",
    names: "Maiden nimet ovat lähteen englanninkielisen luokituksen mukaisia.",
  },
  sv: {
    change: "Förändring",
    percent: "Förändring (%)",
    baseline: "Jämförelseår",
    comparisonNote:
      "Förändringen är årets värde minus föregående års värde. Procentförändringen är skillnaden dividerad med föregående års värde. — anger en saknad eller sekretessbelagd uppgift, en ej jämförbar serie eller en odefinierad procentförändring när jämförelsevärdet är noll. Vid rangordning efter förändring ingår endast beräkningsbara jämförelser.",
    rankedBy: "Rangordnat efter",
    title: "Flyttningar till Finland efter tidigare bosättningsland",
    country: "Tidigare bosättningsland",
    count: "Flyttningar",
    note: "Siffrorna avser flyttningar under året, inte unika personer, medborgarskap eller födelseland. Återvändande finländska medborgare ingår; samma person kan räknas flera gånger. Summor och okända länder ingår inte. Endast publicerade observerade värden rangordnas; saknade eller sekretessbelagda uppgifter är inte noll. Vid lika värden avgör landskoden ordningen.",
    missing: "Det finns inga publicerade observationer för detta urval.",
    excluded: "Landskategorier med saknade eller sekretessbelagda värden",
    names: "Landsnamnen följer källans engelska klassificering.",
  },
  ru: {
    change: "Изменение",
    percent: "Изменение (%)",
    baseline: "Год сравнения",
    comparisonNote:
      "Изменение — разница между текущим и предыдущим годом; процентное изменение — эта разница, делённая на значение предыдущего года. — означает отсутствие или сокрытие данных, несопоставимые ряды или неопределённое процентное изменение при нулевой базе. При ранжировании по изменению учитываются только страны, для которых его можно рассчитать.",
    rankedBy: "Критерий ранжирования",
    title: "Переезды в Финляндию по предыдущей стране проживания",
    country: "Предыдущая страна проживания",
    count: "Переезды",
    note: "Это число переездов за указанный год, а не уникальных людей, гражданство или страна рождения. Включены возвращающиеся граждане Финляндии; один человек может учитываться несколько раз. Итоговые категории и неизвестные страны исключены. Ранжируются только опубликованные наблюдаемые значения; отсутствующие или скрытые значения не считаются нулём. При равенстве значений порядок определяется кодом страны.",
    missing: "Для этого выбора нет опубликованных наблюдений.",
    excluded: "Категории стран с отсутствующими или скрытыми значениями",
    names: "Названия стран приведены по английской классификации источника.",
  },
};
type RankingSource = {
  dataset_key: string;
  period: string;
  source_url: string;
  version_id: string;
  source_updated_at: string;
  retrieved_at: string;
};
export function migrationComparisonQuery(
  raw: PublicSelection,
  source: RankingSource,
  baseline?: RankingSource,
) {
  const plan = migrationRankingPlan(raw);
  if (plan.selection.comparison !== "previous-year") throw Error("PLAN");
  const column = annualRankingColumn(plan.selection.rankBy);
  return {
    text: `WITH current_rows AS (
      SELECT s.country_code,s.value::numeric AS current_value,s.classification,s.unit
      FROM brain.statistics s
      WHERE s.dataset_key=$1 AND s.period=$2 AND s.area_code='SSS'
        AND s.age_code='SSS' AND s.language_code='SSS' AND s.measure_code='muutl-vm41'
        AND s.country_code=ANY($3::text[]) AND s.status='observed' AND s.value IS NOT NULL
    ), previous_rows AS (
      SELECT p.country_code,p.value::numeric AS previous_value,p.classification,p.unit
      FROM brain.statistics p
      WHERE p.dataset_key=$6 AND p.period=$7 AND p.area_code='SSS'
        AND p.age_code='SSS' AND p.language_code='SSS' AND p.measure_code='muutl-vm41'
        AND p.country_code=ANY($3::text[]) AND p.status='observed' AND p.value IS NOT NULL
        AND p.source_url=$8
    ), paired AS (
      SELECT c.country_code,c.current_value,p.previous_value,
        $5::int-count(*) OVER () AS missing
      FROM current_rows c LEFT JOIN previous_rows p
        ON p.country_code=c.country_code
        AND p.classification IS NOT DISTINCT FROM c.classification
        AND p.unit IS NOT DISTINCT FROM c.unit
    ), calculated AS (
      SELECT *,${annualChangeProjection} FROM paired
    )
    SELECT country_code,current_value AS value,previous_value,change,percent_change,missing
    FROM calculated WHERE ${column} IS NOT NULL
    ORDER BY ${column} ${plan.direction},country_code ASC LIMIT $4`,
    values: [
      source.dataset_key,
      source.period,
      plan.countries,
      plan.limit,
      plan.countries.length,
      baseline?.dataset_key ?? null,
      String(Number(source.period) - 1),
      source.source_url,
    ],
  };
}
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
  const comparing = plan.selection.comparison === "previous-year";
  const priorYear = String(Number(source.period) - 1);
  const baseline: RankingSource | undefined = comparing
    ? (
        await db.query(
          `SELECT dataset_key,period,source_url,version_id,source_updated_at,retrieved_at FROM brain.statistics WHERE dataset_key=ANY($1::text[]) AND period=$2 AND source_url=$3 AND area_code='SSS' AND age_code='SSS' AND language_code='SSS' AND measure_code='muutl-vm41' ORDER BY dataset_key LIMIT 1`,
          [plan.datasets, priorYear, source.source_url],
        )
      ).rows[0]
    : undefined;
  const comparisonQuery = comparing
    ? migrationComparisonQuery(plan.selection, source, baseline)
    : undefined;
  const result = comparisonQuery
    ? await db.query(comparisonQuery.text, comparisonQuery.values)
    : await db.query(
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
  const decimal = new Intl.NumberFormat(language, {
    maximumFractionDigits: 1,
    signDisplay: "exceptZero",
  });
  const number = (v: unknown, signed = false) =>
    v === null || v === undefined
      ? "—"
      : (signed ? decimal : format).format(Number(v));
  const headers = comparing
    ? [
        c.country,
        `${c.count} ${source.period}`,
        `${c.count} ${priorYear}`,
        c.change,
        c.percent,
      ]
    : [c.country, c.count];
  const cells = result.rows.map((r) => [
    countries.find((c) => c.code === r.country_code)!.label,
    number(r.value),
    ...(comparing
      ? [
          number(r.previous_value),
          number(r.change, true),
          number(r.percent_change, true),
        ]
      : []),
  ]);
  const header = `| ${headers.join(" | ")} |\n| ${headers.map((_, i) => (i ? "---:" : "---")).join(" | ")} |`;
  const rows = cells.map(
    (row) => `| ${row.map((cell) => cell.replace(/\|/g, "\\|")).join(" | ")} |`,
  );
  return {
    ...(cells.length ? { tables: [{ headers, rows: cells }] } : {}),
    markdown: `## ${c.title} · ${source.period} [1](#source-1)\n\n${c.note}\n\n${comparing ? `${c.baseline}: ${priorYear}${baseline ? " [2](#source-2)" : ""}. ${c.rankedBy}: ${plan.selection.rankBy === "change" ? c.change : plan.selection.rankBy === "percent-change" ? c.percent : c.count}.\n\n${c.comparisonNote}\n\n` : ""}${rows.length ? `${header}\n${rows.join("\n")}` : c.missing}\n\n${c.excluded}: ${result.rows[0]?.missing ?? "—"}. ${c.names}`,
    sources: [source, ...(baseline ? [baseline] : [])].map((s) => ({
      url: s.source_url,
      period: s.period,
      version: s.version_id,
      sourceUpdatedAt: new Date(s.source_updated_at).toISOString(),
      retrievedAt: new Date(s.retrieved_at).toISOString(),
    })),
    memory: {
      version: 1,
      summary: "",
      selections: [{ ...plan.selection, year: source.period }],
    },
  };
}
