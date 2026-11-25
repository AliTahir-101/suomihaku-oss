import type { executeBrainTool } from "./tools";
import places from "../weather/places-2026.json" with { type: "json" };
export type BrainLanguage = "en" | "fi" | "sv" | "ru";
const copy = {
  en: {
    population: "Year-end population",
    weather: "Recorded weather",
    missing: "Unavailable",
    suppressed: "Withheld",
    preliminary: "Preliminary",
    people: "residents",
    growth: "population growth",
    net: "net population change",
    station: "Station",
    days: "observed days",
    previous: "change from previous year",
    coverage: "Incomplete coverage",
    trace: "Precipitation is a lower bound because trace amounts are present.",
    populationNote:
      "Residents at 31 December, not new arrivals. Net change is not the number of people who moved here.",
    weatherNote:
      "Station observations, not municipality-wide averages or a forecast. Missing days are not zero. Changes require matching periods and complete observations at the same station.",
    metrics: [
      "Mean temperature",
      "Highest recorded temperature",
      "Lowest recorded temperature",
      "Recorded precipitation",
      "Frost days (daily minimum below 0°C)",
    ],
  },
  fi: {
    population: "Väkiluku vuoden lopussa",
    weather: "Havaittu sää",
    missing: "Ei saatavilla",
    suppressed: "Salattu",
    preliminary: "Ennakkotieto",
    people: "asukasta",
    growth: "väestönkasvu",
    net: "väkiluvun nettomuutos",
    station: "Asema",
    days: "havaintopäivää",
    previous: "muutos edellisestä vuodesta",
    coverage: "Puutteellinen kattavuus",
    trace:
      "Sademäärä on alaraja, koska mukana on mittausrajan alittavia havaintoja.",
    populationNote:
      "Asukkaat 31. joulukuuta, ei uusia tulijoita. Nettomuutos ei tarkoita muuttaneiden ihmisten määrää.",
    weatherNote:
      "Asemahavaintoja, ei koko kunnan keskiarvoja eikä ennuste. Puuttuva havainto ei ole nolla. Muutos edellyttää samoja ajanjaksoja ja täydellisiä havaintoja samalta asemalta.",
    metrics: [
      "Keskilämpötila",
      "Korkein havaittu lämpötila",
      "Alin havaittu lämpötila",
      "Havaittu sademäärä",
      "Pakkaspäivät (vuorokauden alin lämpötila alle 0°C)",
    ],
  },
  sv: {
    population: "Folkmängd vid årets slut",
    weather: "Observerat väder",
    missing: "Saknas",
    suppressed: "Sekretessbelagt",
    preliminary: "Preliminärt",
    people: "invånare",
    growth: "befolkningstillväxt",
    net: "nettoförändring i folkmängd",
    station: "Station",
    days: "observationsdagar",
    previous: "förändring från föregående år",
    coverage: "Ofullständig täckning",
    trace: "Nederbörden är en undre gräns eftersom spårmängder förekommer.",
    populationNote:
      "Invånare den 31 december, inte nyinflyttade. Nettoförändringen är inte antalet personer som flyttat hit.",
    weatherNote:
      "Stationsobservationer, inte kommunens genomsnitt eller en prognos. Saknade dagar är inte noll. Förändringar kräver samma perioder och fullständiga observationer från samma station.",
    metrics: [
      "Medeltemperatur",
      "Högsta uppmätta temperatur",
      "Lägsta uppmätta temperatur",
      "Uppmätt nederbörd",
      "Frostdagar (dygnets lägsta temperatur under 0°C)",
    ],
  },
  ru: {
    population: "Население на конец года",
    weather: "Измеренная погода",
    missing: "Нет данных",
    suppressed: "Данные скрыты",
    preliminary: "Предварительные данные",
    people: "жителей",
    growth: "рост населения",
    net: "чистое изменение численности населения",
    station: "Станция",
    days: "дней с наблюдениями",
    previous: "изменение к предыдущему году",
    coverage: "Неполные данные",
    trace: "Сумма осадков — нижняя граница из-за следовых количеств.",
    populationNote:
      "Жители на 31 декабря, а не новые прибывшие. Чистое изменение не равно числу переехавших людей.",
    weatherNote:
      "Наблюдения станции, а не средние по муниципалитету и не прогноз. Пропуски не равны нулю. Изменения требуют совпадающих периодов и полных наблюдений на одной станции.",
    metrics: [
      "Средняя температура",
      "Наибольшая измеренная температура",
      "Наименьшая измеренная температура",
      "Измеренные осадки",
      "Дни с заморозками (суточный минимум ниже 0°C)",
    ],
  },
} as const;
export type BrainAnswer = {
  language: BrainLanguage;
  title: string;
  notes: string[];
  rows: Array<{
    area: string;
    name: string;
    station?: string;
    facts: string[];
    paragraphs?: string[];
    emphasis?: string[];
  }>;
  sources: Array<{
    url: string;
    version: string;
    period: string;
    publishedAt?: string;
    sourceUpdatedAt?: string;
    retrievedAt?: string;
  }>;
  outcome: "answered" | "limited" | "unavailable";
};
export function formatBrainAnswer(
  result: Awaited<ReturnType<typeof executeBrainTool>>,
  language: BrainLanguage,
): BrainAnswer {
  const c = copy[language];
  const number = (v: string | number | null, unit = "", status = "") =>
    v === null || !Number.isFinite(Number(v))
      ? status === "suppressed"
        ? c.suppressed
        : c.missing
      : new Intl.NumberFormat(language, {
          maximumFractionDigits: unit === c.people || unit === c.days ? 0 : 2,
        }).format(Number(v)) +
        (unit ? " " + unit : "") +
        (status === "preliminary" ? " (" + c.preliminary + ")" : "");
  const name = (code: string) =>
    places.find((p) => p.code === code)?.name ?? code;
  if (result.tool === "compare_population") {
    const available = result.rows.filter(
      (r) => r.population.value !== null,
    ).length;
    return {
      language,
      title:
        c.population +
        " · " +
        (result.selection.year === "latest"
          ? c.missing
          : result.selection.year),
      notes: [c.populationNote],
      outcome: !available
        ? "unavailable"
        : available < result.rows.length ||
            result.rows.some(
              (r) =>
                r.growth.value === null ||
                r.population.status === "preliminary",
            )
          ? "limited"
          : "answered",
      rows: result.rows.map((r) => ({
        area: r.area,
        name: name(r.area),
        emphasis: [
          String(result.selection.year),
          number(r.population.value, c.people, r.population.status),
          number(r.netChange.value, c.people, r.netChange.status),
          number(r.growth.value, "%", r.growth.status),
        ],
        paragraphs: (() => {
          const population = number(
            r.population.value,
            c.people,
            r.population.status,
          );
          const net = number(r.netChange.value, c.people, r.netChange.status);
          const growth = number(r.growth.value, "%", r.growth.status);
          const year = result.selection.year;
          if (year === "latest")
            return [
              {
                en: `No published population year is available for ${name(r.area)} in our data. This does not mean there were no residents.`,
                fi: `Kunnalle ${name(r.area)} ei ole julkaistua väkilukutietoa aineistossamme. Tämä ei tarkoita, ettei asukkaita ollut.`,
                sv: `Det finns inget publicerat befolkningsår för ${name(r.area)} i våra uppgifter. Det betyder inte att det saknades invånare.`,
                ru: `В наших данных нет опубликованных годовых данных о населении ${name(r.area)}. Это не означает отсутствие жителей.`,
              }[language],
            ];
          if (r.population.value === null)
            return [
              {
                en: `The year-end population for ${name(r.area)} in ${year} is ${population.toLowerCase()}. A missing figure does not mean there were no residents.`,
                fi: `${name(r.area)}, vuoden ${year} lopun väkiluku: ${population}. Puuttuva luku ei tarkoita, ettei asukkaita ollut.`,
                sv: `Folkmängden i ${name(r.area)} vid slutet av ${year}: ${population}. En saknad uppgift betyder inte att det saknades invånare.`,
                ru: `Население ${name(r.area)} на конец ${year} года: ${population}. Отсутствие данных не означает отсутствие жителей.`,
              }[language],
            ];
          return [
            {
              en: `At the end of ${year}, ${name(r.area)} had ${population}. The net population change from the previous year was ${net}; the percentage change was ${growth}. These figures describe the resident population, rather than the number of new arrivals.`,
              fi: `Vuoden ${year} lopussa kunnassa ${name(r.area)} oli ${population}. Väkiluvun nettomuutos edellisestä vuodesta oli ${net} ja prosentuaalinen muutos ${growth}. Luvut kuvaavat asukasväestöä, eivät uusien tulijoiden määrää.`,
              sv: `Vid slutet av ${year} hade ${name(r.area)} ${population}. Nettoförändringen från föregående år var ${net} och den procentuella förändringen ${growth}. Uppgifterna beskriver den bosatta befolkningen, inte antalet nyinflyttade.`,
              ru: `На конец ${year} года население ${name(r.area)} составляло ${population}. Чистое изменение к предыдущему году: ${net}, процентное изменение: ${growth}. Это данные о проживающем населении, а не о числе новых прибывших.`,
            }[language],
          ];
        })(),
        facts: [
          number(r.population.value, c.people, r.population.status),
          c.net +
            ": " +
            number(r.netChange.value, c.people, r.netChange.status),
          c.growth + ": " + number(r.growth.value, "%", r.growth.status),
        ],
      })),
      sources: result.source
        ? [
            {
              url: result.context.source,
              version: result.source.version,
              period: result.selection.year + "-12-31",
              sourceUpdatedAt: new Date(result.source.updatedAt).toISOString(),
              retrievedAt: new Date(result.source.retrievedAt).toISOString(),
            },
          ]
        : [],
    };
  }
  if ("status" in result)
    return {
      language,
      title: c.weather + " · " + result.selection.year,
      notes: [c.missing, c.weatherNote],
      rows: [],
      sources: [],
      outcome: "unavailable",
    };
  const available = result.rows.some((r) =>
    r.metrics.some((m) => m.value !== null),
  );
  const incomplete = result.rows.some((r) =>
    r.metrics.some((m) => !m.complete || m.delta === null),
  );
  return {
    language,
    title: c.weather + " · " + result.window.start + " – " + result.window.end,
    notes: [
      c.weatherNote,
      ...(result.rows.some((r) => r.metrics.some((m) => m.traceDays))
        ? [c.trace]
        : []),
    ],
    outcome: !available ? "unavailable" : incomplete ? "limited" : "answered",
    rows: result.rows.map((r) => ({
      area: r.area,
      name: name(r.area),
      station: r.station
        ? c.station + ": " + r.station.name
        : c.station + ": " + c.missing,
      emphasis: r.metrics.flatMap((m) => {
        const unit =
          m.unit === "days"
            ? { en: "days", fi: "päivää", sv: "dagar", ru: "дней" }[language]
            : m.unit;
        return [number(m.value, unit), number(m.delta, unit)];
      }),
      paragraphs: r.metrics.map((m, i) => {
        const unit =
          m.unit === "days"
            ? { en: "days", fi: "päivää", sv: "dagar", ru: "дней" }[language]
            : m.unit;
        const value = number(m.value, unit),
          delta = number(m.delta, unit);
        return {
          en: `${c.metrics[i]}: ${value}. This is based on ${m.count} of ${result.window.days} days in the selected period${m.complete ? "." : ", so coverage is incomplete."} The change from the previous year is ${delta}.`,
          fi: `${c.metrics[i]}: ${value}. Tulos perustuu ${m.count} havaintopäivään valitun jakson ${result.window.days} päivästä.${m.complete ? "" : " Kattavuus on puutteellinen."} Muutos edellisestä vuodesta: ${delta}.`,
          sv: `${c.metrics[i]}: ${value}. Uppgiften bygger på ${m.count} av ${result.window.days} dagar under den valda perioden.${m.complete ? "" : " Täckningen är ofullständig."} Förändringen från föregående år: ${delta}.`,
          ru: `${c.metrics[i]}: ${value}. Данные охватывают ${m.count} из ${result.window.days} дней выбранного периода.${m.complete ? "" : " Покрытие неполное."} Изменение к предыдущему году: ${delta}.`,
        }[language];
      }),
      facts: r.metrics.map(
        (m, i) =>
          c.metrics[i] +
          ": " +
          number(
            m.value,
            m.unit === "days"
              ? { en: "days", fi: "päivää", sv: "dagar", ru: "дней" }[language]
              : m.unit,
          ) +
          "; " +
          m.count +
          "/" +
          result.window.days +
          " " +
          c.days +
          (m.complete ? "" : " — " + c.coverage) +
          "; " +
          c.previous +
          ": " +
          number(
            m.delta,
            m.unit === "days"
              ? { en: "days", fi: "päivää", sv: "dagar", ru: "дней" }[language]
              : m.unit,
          ),
      ),
    })),
    sources: [
      {
        url: result.context.source,
        version: result.source.build_id,
        period: result.window.start + "/" + result.window.end,
        publishedAt: new Date(result.source.published_at).toISOString(),
      },
    ],
  };
}
export function answerMarkdown(answer: BrainAnswer) {
  const escape = (text: string) =>
    text.replace(/[\\`*_<>{}\[\]#|]/g, "\\$&").replace(/[\r\n]+/g, " ");
  return (
    "# " +
    escape(answer.title) +
    "\n\n" +
    answer.notes.map(escape).join("\n\n") +
    "\n\n" +
    answer.rows
      .map(
        (r) =>
          "## " +
          escape(r.name) +
          "\n\n" +
          (r.station ? escape(r.station) + "\n\n" : "") +
          r.facts.map((f) => "- " + escape(f)).join("\n"),
      )
      .join("\n\n") +
    "\n\n" +
    answer.sources
      .map(
        (s) =>
          "[" +
          { en: "Source", fi: "Lähde", sv: "Källa", ru: "Источник" }[
            answer.language
          ] +
          "](" +
          s.url +
          ")\n\n" +
          {
            en: "Data period",
            fi: "Tietojen ajanjakso",
            sv: "Dataperiod",
            ru: "Период данных",
          }[answer.language] +
          ": " +
          s.period +
          "\n\n" +
          {
            en: "Publication record",
            fi: "Julkaisutiedot",
            sv: "Publiceringsuppgifter",
            ru: "Сведения о публикации",
          }[answer.language] +
          ": `" +
          JSON.stringify({
            version: s.version,
            sourceUpdatedAt: s.sourceUpdatedAt,
            retrievedAt: s.retrievedAt,
            publishedAt: s.publishedAt,
          }) +
          "`",
      )
      .join("\n\n") +
    "\n"
  );
}
