import type { Client } from "pg";
import type { BrainLanguage } from "./answer";
import type { ChatResult } from "./chat-result";
import { publicSelection } from "./public-chat-contract";
import { brainCatalogue } from "./catalogue";
import places from "../weather/places-2026.json" with { type: "json" };

// SQL identifiers/expressions come only from this reviewed catalogue, never the model.
const metrics = {
  frost: {
    column: "minimum",
    expression: "count(*) FILTER (WHERE minimum < 0)",
    unit: "days",
  },
  mean: { column: "mean", expression: "avg(mean)", unit: "°C" },
  low: { column: "minimum", expression: "min(minimum)", unit: "°C" },
  high: { column: "maximum", expression: "max(maximum)", unit: "°C" },
  rain: {
    column: "rain",
    expression: "sum(CASE WHEN rain=-1 THEN 0 ELSE rain END)",
    unit: "mm",
  },
} as const;
type Publication = {
  build_id: string;
  start_day: string;
  end_day: string;
  published_at: string | Date;
};
export function weatherRankingPlan(raw: unknown, publication: Publication) {
  const selection = publicSelection(raw as Record<string, unknown>);
  if (selection.topic !== "weather-ranking") throw Error("PLAN");
  const [key, direction, count] = selection.detail.split(":");
  const metric = metrics[key as keyof typeof metrics];
  // Annual preferences must never compare a partial current year with complete years.
  const latest =
    Number(publication.end_day.slice(0, 4)) -
    (publication.end_day.endsWith("12-31") ? 0 : 1);
  const year = selection.year === "latest" ? String(latest) : selection.year;
  const start = `${year}-01-01`,
    end = `${year}-12-31`;
  const days = (Date.parse(end) - Date.parse(start)) / 86400000 + 1;
  const scope = selection.areas.length
    ? places.filter((p) => selection.areas.includes(p.code))
    : places;
  return {
    selection: { ...selection, year },
    key,
    metric,
    direction: direction === "lowest" ? "ASC" : "DESC",
    limit: Number(count),
    start,
    end,
    days,
    scope,
    available: start >= publication.start_day && end <= publication.end_day,
  };
}
export function weatherRankingQuery(raw: unknown, publication: Publication) {
  const p = weatherRankingPlan(raw, publication);
  return {
    text: `WITH annual AS (
    SELECT region,station_id,name,
      count(${p.metric.column})::int AS observed_days,
      count(DISTINCT day)::int AS distinct_days,
      count(*)::int AS row_days,
      ${p.metric.expression}::float8 AS value,
      count(*) FILTER (WHERE rain=0)::int AS trace_days,
      bool_and(jsonb_array_length(periods)>0 AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(periods) p
        WHERE p->>'start' <= $4 AND p->>'end' >= $3
        AND (p->>'region' IS DISTINCT FROM region
          OR (p->>'latitude')::float8 IS DISTINCT FROM latitude
          OR (p->>'longitude')::float8 IS DISTINCT FROM longitude)
      )) AS stable
    FROM brain.weather_days
    WHERE build_id=$1 AND region=ANY($2::text[]) AND day >= $3 AND day <= $4
    GROUP BY region,station_id,name
  ), eligible AS (
    SELECT *,row_number() OVER (PARTITION BY region ORDER BY station_id) AS station_rank
    FROM annual WHERE stable AND observed_days=$5 AND distinct_days=$5 AND row_days=$5
      AND value IS NOT NULL ${p.key === "rain" ? "AND trace_days=0" : ""}
  ), ranked AS (
    SELECT *,count(*) OVER()::int AS eligible_regions
    FROM eligible WHERE station_rank=1
  ) SELECT region,station_id,name,value,observed_days,eligible_regions,
    (SELECT count(DISTINCT region)::int FROM annual) AS observed_regions
    FROM ranked ORDER BY value ${p.direction},region,station_id LIMIT $6`,
    values: [
      publication.build_id,
      p.scope.map((p) => p.name),
      p.start,
      p.end,
      p.days,
      p.limit + 1,
    ],
  };
}
const copy = {
  en: {
    title: "Recorded weather comparison",
    caveat:
      "One station per municipality; it may be remote or coastal and may not represent residential conditions. This historical year is not a climate normal or a forecast.",
    municipality: "Municipality",
    station: "Observation station",
    measures: [
      "Frost days",
      "Mean temperature",
      "Lowest temperature",
      "Highest temperature",
      "Precipitation",
    ],
    days: "days",
    scope: "Municipalities in the selected scope",
    eligible: "Municipalities with complete comparable records",
    missing:
      "No complete calendar-year records are available for this selection.",
    note: "The leading entries are candidates to investigate for the selected weather preference. This is a conditional shortlist, not an assessment of housing, work or overall suitability. One stable observation station per municipality is used; stations with incomplete daily coverage are excluded. Ties use municipality name, and station selection uses station ID rather than the most favourable weather. Municipalities are not necessarily cities. A station may be remote or coastal rather than in a residential centre; these data do not establish residential-site conditions. Station observations are not municipality-wide averages. A single historical year is not a climate normal or a forecast; fewer recorded frost days do not guarantee frost-free winters. Frost days mean daily minimum temperature below 0°C. Precipitation rankings exclude trace totals that are only lower bounds.",
  },
  fi: {
    title: "Havaitun sään vertailu",
    caveat:
      "Vertailussa käytetään yhtä asemaa kustakin kunnasta. Asema voi sijaita syrjässä tai rannikolla, eivätkä havainnot välttämättä kuvaa asuinalueen oloja. Yksi havaintovuosi ei kuvaa pitkän ajan ilmastoa eikä ennusta tulevaa.",
    municipality: "Kunta",
    station: "Havaintoasema",
    measures: [
      "Pakkaspäivät",
      "Keskilämpötila",
      "Alin lämpötila",
      "Ylin lämpötila",
      "Sademäärä",
    ],
    days: "päivää",
    scope: "Valittuun alueeseen kuuluvia kuntia",
    eligible: "Kuntia, joista on täydelliset vertailukelpoiset havainnot",
    missing:
      "Valinnalle ei ole saatavilla koko kalenterivuoden kattavia havaintoja.",
    note: "Listan kärkikohteita voi tutkia vaihtoehtoina valitun säätoiveen perusteella. Vertailu ei arvioi asumista, työtä tai paikan yleistä sopivuutta. Jokaisesta kunnasta käytetään yhtä paikallaan pysynyttä havaintoasemaa. Puutteelliset päivähavainnot suljetaan pois. Tasatilanteet järjestetään kunnan nimen mukaan, ja asema valitaan tunnuksen, ei suotuisimman sään perusteella. Kaikki kunnat eivät ole kaupunkeja. Asema voi sijaita kaukana asutuksesta tai rannikolla, joten havainnot eivät osoita asuinalueen olosuhteita. Aseman havainnot eivät ole koko kunnan keskiarvoja. Yksi havaintovuosi ei kuvaa pitkän ajan ilmastoa eikä ennusta tulevaa. Vähäisempi pakkaspäivien määrä ei takaa pakkasetonta talvea. Pakkaspäivänä vuorokauden alin lämpötila on alle 0°C. Sademäärien vertailusta poistetaan summat, jotka ovat jälkihavaintojen vuoksi vain alarajoja.",
  },
  sv: {
    title: "Jämförelse av observerat väder",
    caveat:
      "En station per kommun används. Stationen kan ligga avsides eller vid kusten och behöver inte spegla förhållandena i bostadsområden. Ett historiskt år är varken en klimatnormal eller en prognos.",
    municipality: "Kommun",
    station: "Observationsstation",
    measures: [
      "Frostdagar",
      "Medeltemperatur",
      "Lägsta temperatur",
      "Högsta temperatur",
      "Nederbörd",
    ],
    days: "dagar",
    scope: "Kommuner inom urvalet",
    eligible: "Kommuner med fullständiga jämförbara observationer",
    missing:
      "Det finns inga observationer som täcker ett helt kalenderår för detta urval.",
    note: "De främsta alternativen är värda att undersöka utifrån det valda väderönskemålet. Urvalet bedömer inte bostäder, arbete eller allmän lämplighet. En geografiskt stabil station per kommun används; ofullständiga dagliga serier utesluts. Vid lika värden används kommunnamnet, och stationen väljs efter ID, inte efter det mest gynnsamma vädret. Alla kommuner är inte städer. Stationen kan ligga avsides eller vid kusten och visar inte nödvändigtvis förhållandena i ett bostadsområde. Stationsobservationer är inte genomsnitt för hela kommunen. Ett historiskt år är varken en klimatnormal eller en prognos. Färre observerade frostdagar garanterar inte frostfria vintrar. Frostdagar har en dygnsminimitemperatur under 0°C. Nederbördsserier med spårvärden som endast ger en nedre gräns utesluts.",
  },
  ru: {
    title: "Сравнение наблюдений погоды",
    caveat:
      "Используется одна станция на муниципалитет. Она может находиться вдали от жилья или на побережье, поэтому наблюдения могут не отражать условия в жилых районах. Данные за один прошлый год — не климатическая норма и не прогноз.",
    municipality: "Муниципалитет",
    station: "Станция наблюдений",
    measures: [
      "Дни с заморозками",
      "Средняя температура",
      "Минимальная температура",
      "Максимальная температура",
      "Осадки",
    ],
    days: "дней",
    scope: "Муниципалитетов в выбранной области",
    eligible: "Муниципалитетов с полными сопоставимыми наблюдениями",
    missing: "Для этого выбора нет наблюдений за полный календарный год.",
    note: "Первые варианты в списке стоит изучить с учётом выбранного погодного предпочтения. Список не оценивает жильё, работу или общую пригодность места для жизни. Для каждого муниципалитета используется одна станция без изменения местоположения; неполные ежедневные ряды исключаются. При равенстве значений порядок определяется названием муниципалитета. Станция выбирается по идентификатору, а не по наиболее благоприятной погоде. Не все муниципалитеты являются городами. Станция может находиться вдали от жилых районов или на побережье, поэтому эти данные не устанавливают условия в месте проживания. Наблюдения станции не являются средними по всему муниципалитету. Один прошлый год — не климатическая норма и не прогноз. Меньше дней с заморозками не гарантирует зиму без морозов. Учитываются дни с минимальной температурой ниже 0°C. Из сравнения осадков исключаются суммы, которые из-за следовых значений являются лишь нижней границей.",
  },
};
const escape = (s: unknown) =>
  String(s)
    .replace(/[\\`*_<>{}\[\]#|]/g, "\\$&")
    .replace(/[\r\n]+/g, " ");
export async function weatherRankingAnswer(
  db: Pick<Client, "query">,
  raw: unknown,
  language: BrainLanguage,
): Promise<ChatResult> {
  const checked = publicSelection(raw as Record<string, unknown>);
  if (checked.topic !== "weather-ranking") throw Error("PLAN");
  const publications = await db.query(
    "SELECT build_id,start_day,end_day,published_at FROM brain.weather_publication LIMIT 2",
  );
  if (publications.rows.length > 1) throw Error("INCOMPATIBLE_DATA");
  const c = copy[language],
    publication = publications.rows[0] as Publication | undefined;
  const missing = { markdown: c.missing, sources: [] };
  if (!publication) return missing;
  const p = weatherRankingPlan(checked, publication);
  if (!p.available) return missing;
  const query = weatherRankingQuery(checked, publication);
  const result = await db.query(query.text, query.values);
  if (result.rows.length > p.limit + 1) throw Error("READ_BUDGET");
  if (!result.rows.length) return missing;
  const label = c.measures[Object.keys(metrics).indexOf(p.key)];
  const headers = [
    c.municipality,
    c.station,
    p.metric.unit === "days" ? label : `${label} (${p.metric.unit})`,
  ];
  const rows = result.rows.slice(0, p.limit).map((r) => [
    language === "sv"
      ? (places.find((p) => p.name === r.region)?.nameSv ?? r.region)
      : r.region,
    `${r.name} (${r.station_id})`,
    new Intl.NumberFormat(language, {
      maximumFractionDigits: p.key === "frost" ? 0 : 1,
    }).format(r.value),
  ]);
  const caption = `${c.title} · ${p.selection.year}. ${c.eligible}: ${result.rows[0].eligible_regions}/${p.scope.length}. ${c.caveat}`;
  const namedScope = checked.areas.length > 0;
  const leadingLabels = rows
    .filter((_, i) => result.rows[i].value === result.rows[0].value)
    .map((row) => row[0]);
  const table = { headers, rows, caption, ...(namedScope ? {} : {leadingLabels}) };
  const scopeNote = {
    en: "Observations for the explicitly selected municipalities only. Row order does not establish a nationwide rank or a recommended place to live.",
    fi: "Havainnot koskevat vain erikseen valittuja kuntia. Rivien järjestys ei osoita valtakunnallista sijoitusta eikä suositusta asuinpaikasta.",
    sv: "Observationerna gäller endast de uttryckligen valda kommunerna. Radordningen visar ingen nationell placering eller rekommendation om bostadsort.",
    ru: "Наблюдения относятся только к явно выбранным муниципалитетам. Порядок строк не означает место в общенациональном рейтинге или рекомендацию места жительства.",
  }[language];
  const markdown = [
    `## ${c.title} · ${p.selection.year}`,
    namedScope ? scopeNote + " [1](#source-1)" : {
      en: `Ordered by ${label}, ${p.direction === "ASC" ? "lowest" : "highest"} first. These are the leading results among eligible municipalities, not all available observations.`,
      fi: `Järjestysperuste: ${label}, ${p.direction === "ASC" ? "pienin" : "suurin"} ensin. Taulukossa ovat vertailuun kelpaavien kuntien kärkikohteet, eivät kaikki saatavilla olevat havainnot.`,
      sv: `Sorterat efter ${label}, ${p.direction === "ASC" ? "lägst" : "högst"} först. Tabellen visar de främsta alternativen bland jämförbara kommuner, inte alla tillgängliga observationer.`,
      ru: `Порядок по показателю «${label}»: сначала ${p.direction === "ASC" ? "наименьшее" : "наибольшее"} значение. Это первые результаты среди муниципалитетов с сопоставимыми данными, а не все доступные наблюдения.`,
    }[language] + " [1](#source-1)",
    namedScope ? "" : {
      en: "Leading municipality for the selected ordering",
      fi: "Järjestyksen mukainen kärkikunta",
      sv: "Främsta kommun enligt den valda sorteringen",
      ru: "Первый муниципалитет по выбранному порядку",
    }[language] +
      ": " +
      leadingLabels.map(escape).join(", ") +
      ". [1](#source-1)",
    `| ${headers.map(escape).join(" | ")} |\n| ${headers.map(() => "---").join(" | ")} |\n${rows.map((r) => `| ${r.map(escape).join(" | ")} |`).join("\n")}\n\n[1](#source-1)`,
    `${caption} [1](#source-1)`,
    `${namedScope ? c.caveat : c.note} [1](#source-1)`,
  ].filter(Boolean).join("\n\n");
  return {
    markdown,
    tables: [table],
    sources: [
      {
        url: brainCatalogue.tools.compare_weather.source,
        period: p.selection.year,
        version: publication.build_id,
        retrievedAt: new Date(publication.published_at).toISOString(),
      },
    ],
  };
}
