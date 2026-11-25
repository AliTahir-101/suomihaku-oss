import { weatherRankingAnswer } from "./weather-ranking";
import { migrationRankingAnswer } from "./migration-ranking";
import type { Client } from "pg";
import type { BrainLanguage } from "./answer";
import type { ChatResult } from "./chat-result";
import { publicSelection, type PublicSelection } from "./public-chat-contract";
import {
  publicDatasets,
  readPublicStatistics,
  readPublicServiceContacts,
} from "./public-read";
import copy from "./public-chat-copy.json";
import places from "../weather/places-2026.json" with { type: "json" };
import {
  findServiceCandidates,
  type ServiceShortlist,
} from "./service-discovery";
import { optionalObject } from "../ptv/national-contract";
const esc = (s: unknown) =>
  String(s ?? "")
    .replace(/[\\`*_<>{}\[\]#|]/g, "\\$&")
    .replace(/[\r\n]+/g, " ");
const profiles = {
  languages: {
    dataset: "languages-municipalities-2026",
    measures: ["vaerak-vaesto"],
    unit: "residents",
  },
  age: {
    dataset: "age-municipalities-2026",
    measures: ["vaesto_alle15_p", "vaesto_15_64_p", "vaesto_yli64_p"],
    unit: "%",
  },
  employment: {
    dataset: "economy-employment-live",
    measures: ["tyokay-tyollisyysaste", "tyokay-tyottomyysaste"],
    unit: "%",
  },
  rents: {
    dataset: "economy-rents-live",
    measures: ["asvu_keskineliovuokra"],
    unit: "€/m²/month",
  },
  "rent-distribution": {
    dataset: "economy-rent-distribution-live",
    measures: ["asvu_q1", "asvu_mediaani", "asvu_q3"],
    unit: "€/month",
  },
  crime: {
    dataset: "safety-preview-crime-live",
    measures: [
      "crime-theft-count",
      "crime-robbery-count",
      "crime-assault-count",
      "crime-damage-count",
    ],
    unit: "offences",
  },
  "road-accidents": {
    dataset: "safety-preview-road-accidents-live",
    measures: ["road-accidents", "road-injured", "road-deaths"],
    unit: "number",
  },
} as const;
const measureNames: Record<string, string[]> = {
  "vaerak-vaesto": ["Residents", "Asukkaita", "Invånare", "Жители"],
  vaesto_alle15_p: [
    "Under 15",
    "Alle 15-vuotiaat",
    "Under 15 år",
    "Младше 15 лет",
  ],
  vaesto_15_64_p: ["Ages 15–64", "15–64-vuotiaat", "15–64 år", "15–64 года"],
  vaesto_yli64_p: [
    "Ages 65+",
    "65 vuotta täyttäneet",
    "65 år och äldre",
    "65 лет и старше",
  ],
  "tyokay-tyollisyysaste": [
    "Employment rate",
    "Työllisyysaste",
    "Sysselsättningsgrad",
    "Уровень занятости",
  ],
  "tyokay-tyottomyysaste": [
    "Unemployment rate",
    "Työttömyysaste",
    "Arbetslöshetsgrad",
    "Уровень безработицы",
  ],
  asvu_keskineliovuokra: [
    "Average rent",
    "Keskivuokra",
    "Genomsnittlig hyra",
    "Средняя аренда",
  ],
  asvu_q1: [
    "Lower quartile",
    "Alakvartiili",
    "Nedre kvartil",
    "Нижний квартиль",
  ],
  asvu_mediaani: ["Median", "Mediaani", "Median", "Медиана"],
  asvu_q3: [
    "Upper quartile",
    "Yläkvartiili",
    "Övre kvartil",
    "Верхний квартиль",
  ],
  "crime-theft-count": [
    "Recorded theft offences",
    "Tietoon tulleet varkaudet",
    "Registrerade stöldbrott",
    "Зарегистрированные кражи",
  ],
  "crime-robbery-count": [
    "Recorded robberies",
    "Tietoon tulleet ryöstöt",
    "Registrerade rån",
    "Зарегистрированные грабежи",
  ],
  "crime-assault-count": [
    "Recorded assaults",
    "Tietoon tulleet pahoinpitelyt",
    "Registrerad misshandel",
    "Зарегистрированные нападения",
  ],
  "crime-damage-count": [
    "Recorded property damage",
    "Tietoon tulleet vahingonteot",
    "Registrerad skadegörelse",
    "Зарегистрированный ущерб имуществу",
  ],
  "road-accidents": [
    "Injury/death accidents",
    "Henkilövahinko-onnettomuudet",
    "Olyckor med personskador",
    "ДТП с пострадавшими",
  ],
  "road-injured": [
    "People injured",
    "Loukkaantuneet",
    "Skadade personer",
    "Раненые",
  ],
  "road-deaths": ["Fatalities", "Kuolleet", "Dödade", "Погибшие"],
  "muutl-vm41": ["Moves", "Muutot", "Flyttningar", "Переезды"],
};
export async function publicChatAnswer(
  db: Pick<Client, "query">,
  raw: Record<string, unknown>,
  language: BrainLanguage,
  serviceShortlist?: ServiceShortlist,
): Promise<ChatResult> {
  const checked = publicSelection(raw);
  if (checked.topic === "weather-ranking")
    return weatherRankingAnswer(db, checked, language);
  if (checked.topic === "migration-ranking")
    return migrationRankingAnswer(db, checked, language);
  const p = { ...checked, topic: checked.topic },
    c = copy[language],
    li = ["en", "fi", "sv", "ru"].indexOf(language);
  if (p.topic === "services")
    return {
      ...(await serviceAnswer(db, p, language, serviceShortlist)),
      directoryCoverage: "non-exhaustive-service-records",
    };
  const origin = p.topic === "arrivals" || p.topic === "birth-municipalities";
  const profile = origin
    ? {
        dataset: "",
        measures: [p.topic === "arrivals" ? "muutl-vm41" : "vaerak-vaesto"],
        unit: p.topic === "arrivals" ? "moves" : "residents",
      }
    : profiles[p.topic as keyof typeof profiles];
  const datasetKeys = origin
    ? Object.keys(publicDatasets).filter((k) =>
        k.startsWith(`origins-${p.topic}-`),
      )
    : [profile.dataset];
  const measures = profile.measures.map((m) =>
    ["rents", "rent-distribution"].includes(p.topic)
      ? `${m}:rooms-${p.detail}`
      : m,
  );
  const lang = p.topic === "languages" ? p.detail : "SSS",
    country = origin ? p.detail : "SSS";
  const quarter = ["rents", "rent-distribution"].includes(p.topic);
  const latest = await db.query(
    `SELECT dataset_key,period FROM brain.statistics WHERE dataset_key=ANY($1::text[]) AND area_code=ANY($2::text[]) AND measure_code=ANY($3::text[]) AND language_code=$4 AND country_code=$5 AND age_code='SSS' AND ($6='latest' OR period=$6 OR ($7::boolean AND period LIKE $6||'Q%')) ORDER BY period DESC LIMIT 1`,
    [datasetKeys, p.areas, measures, lang, country, p.year, quarter],
  );
  const selected = latest.rows[0];
  const year = selected?.period ?? p.year;
  const heading = `## ${c.titles[p.topic]}${p.detail ? ` (${esc(p.detail)})` : ""} · ${esc(year)}`;
  if (!selected)
    return {
      markdown:
        heading +
        "\n\n" +
        p.areas
          .map(
            (area) =>
              `### ${esc(places.find((x) => x.code === area)!.name)}\n\n${c.missing}`,
          )
          .join("\n\n") +
        "\n\n" +
        c.notes[p.topic],
      sources: [],
    };
  const data = await readPublicStatistics(db, {
    dataset: selected.dataset_key,
    areas: p.areas,
    periods: [year],
    measures,
    languages: [lang],
    countries: [country],
    ages: ["SSS"],
  });
  const first = data.rows[0];
  const sources = first
    ? [
        {
          url: first.source_url,
          version: first.version_id,
          period: year,
          sourceUpdatedAt: first.source_updated_at
            ? new Date(first.source_updated_at).toISOString()
            : undefined,
          retrievedAt: new Date(first.retrieved_at).toISOString(),
        },
      ]
    : [];
  const unit =
    profile.unit === "residents"
      ? ["residents", "asukasta", "invånare", "жителей"][li]
      : profile.unit === "moves"
        ? ["moves", "muuttoa", "flyttningar", "переездов"][li]
        : profile.unit === "offences"
          ? ["offences", "rikosta", "brott", "правонарушений"][li]
          : profile.unit === "number"
            ? ""
            : profile.unit === "€/m²/month"
              ? ["€/m²/month", "€/m²/kk", "€/m²/månad", "€/м²/мес."][li]
              : profile.unit === "€/month"
                ? ["€/month", "€/kk", "€/månad", "€/мес."][li]
                : profile.unit;
  const sections = p.areas.map((area) => {
    const place = places.find((x) => x.code === area)!;
    const rows = data.rows.filter((r) => r.area_code === area);
    const lines = measures.map((measure) => {
      const r = rows.find((r) => r.measure_code === measure);
      const value =
        r?.value == null
          ? r?.status === "suppressed"
            ? c.withheld
            : c.missing
          : `${new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(Number(r.value))}${unit ? " " + unit : ""}`;
      return `- ${measureNames[measure.split(":")[0]]?.[li] ?? esc(measure)}: **${esc(value)}**${r?.status === "preliminary" ? ` (${c.preliminary})` : ""}${r && sources.length ? " [1](#source-1)" : ""}`;
    });
    return `### ${esc(language === "sv" ? place.nameSv : place.name)}\n\n${lines.join("\n")}`;
  });
  const table = {
    headers: [
      ["Municipality", "Kunta", "Kommun", "Муниципалитет"][li],
      ["Measure", "Mittari", "Mått", "Показатель"][li],
      ["Value", "Arvo", "Värde", "Значение"][li],
    ],
    rows: p.areas.flatMap((area) =>
      measures.map((measure) => {
        const place = places.find((x) => x.code === area)!;
        const r = data.rows.find(
          (r) => r.area_code === area && r.measure_code === measure,
        );
        const value =
          r?.value == null
            ? r?.status === "suppressed"
              ? c.withheld
              : c.missing
            : new Intl.NumberFormat(language, {
                maximumFractionDigits: 2,
              }).format(Number(r.value)) + (unit ? " " + unit : "");
        return [
          language === "sv" ? place.nameSv : place.name,
          measureNames[measure.split(":")[0]]?.[li] ?? measure,
          value +
            (r?.status === "preliminary" ? " (" + c.preliminary + ")" : ""),
        ];
      }),
    ),
    caption:
      c.titles[p.topic] +
      " · " +
      year +
      (["rents", "rent-distribution"].includes(p.topic)
        ? ". " +
          ["Rooms", "Huoneita", "Rum", "Комнат"][li] +
          ": " +
          (p.detail === "3" ? "3+" : p.detail)
        : "") +
      ". " +
      c.notes[p.topic] +
      (data.truncated ? " " + c.more : ""),
  };
  return {
    ...(sources.length ? { tables: [table] } : {}),
    markdown: [
      heading,
      p.topic === "languages" && /^[a-z]{2,3}$/.test(p.detail)
        ? `**${esc(new Intl.DisplayNames([language], { type: "language" }).of(p.detail) ?? p.detail)}**`
        : "",
      ["rents", "rent-distribution"].includes(p.topic)
        ? `${["Rooms", "Huoneita", "Rum", "Комнат"][li]}: **${p.detail === "3" ? "3+" : p.detail}**`
        : "",
      ...sections,
      c.notes[p.topic],
      data.truncated ? c.more : "",
    ]
      .filter(Boolean)
      .join("\n\n"),
    sources,
  };
}
async function serviceAnswer(
  db: Pick<Client, "query">,
  p: PublicSelection,
  language: BrainLanguage,
  serviceShortlist?: ServiceShortlist,
): Promise<ChatResult> {
  const c = copy[language];
  const shortlist = serviceShortlist ?? (await findServiceCandidates(db, p));
  const selected = shortlist.candidates.slice(0, 2);
  const heading = `## ${c.titles.services} (${esc(p.detail)}) · latest\n\n### ${esc(places.find((x) => x.code === p.areas[0])!.name)}`;
  if (!selected.length)
    return {
      markdown:
        heading +
        "\n\n" +
        [
          "I could not find a reliable match in this limited service search. This does not mean the service is unavailable. Try a different service name or check the public service directory.",
          "Tästä rajatusta palveluhausta ei löytynyt luotettavaa osumaa. Se ei tarkoita, ettei palvelua olisi saatavilla. Kokeile toista palvelun nimeä tai tarkista julkinen palveluhakemisto.",
          "Jag hittade ingen säker träff i denna begränsade tjänstesökning. Det betyder inte att tjänsten saknas. Prova ett annat tjänstenamn eller kontrollera den offentliga tjänstekatalogen.",
          "В этом ограниченном поиске не найдено подходящей услуги. Это не означает, что услуги нет. Попробуйте другое название или проверьте каталог государственных услуг.",
        ][["en", "fi", "sv", "ru"].indexOf(language)] +
        "\n\n" +
        c.notes.services,
      sources: [],
    };
  const contacts = await readPublicServiceContacts(
    db,
    selected.map((s) => s.service_id),
    language,
    Object.fromEntries(selected.map((s) => [s.service_id, s.build_id])),
  );
  const sources: ChatResult["sources"] = [];
  const sections: string[] = [];
  for (const service of selected) {
    const contact = contacts.find((x) => x.serviceId === service.service_id);
    if (!contact) throw Error("PTV_BUILD_CHANGED");
    const chunks = [`#### ${esc(service.name)}`];
    if (service.evidence && service.source_url) {
      sources.push({
        url: service.source_url,
        version: service.build_id,
        period:
          "PTV snapshot " +
          new Date(service.published_at).toISOString().slice(0, 10),
      });
      chunks.push(
        `PTV original passage (${service.source_language}):\n\n> ${esc(service.evidence).replaceAll("\n", "\n> ")} [${sources.length}](#source-${sources.length})`,
      );
    }
    for (const ch of contact.channels.slice(0, 1)) {
      sources.push({
        url: ch.source,
        version: service.build_id,
        period: new Date(String(ch.sourceUpdatedAt ?? service.published_at))
          .toISOString()
          .slice(0, 10),
        publishedAt: new Date(service.published_at).toISOString(),
      });
      const cite = `[${sources.length}](#source-${sources.length})`;
      const emails = Array.isArray(ch.emails)
        ? ch.emails.flatMap((e) => {
            const o = optionalObject(e);
            return Object.values(o).filter(
              (v): v is string =>
                typeof v === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
            );
          })
        : [];
      chunks.push(
        `**${esc(ch.name || service.name)}** · ${c.providerText}: ${esc(ch.language || "—")} ${cite}`,
      );
      chunks.push(
        ...ch.phones.map(
          (v) =>
            `- ${c.phone}: **${esc(v.number)}**${v.charge ? ` (${esc(v.charge)})` : ""} ${cite}`,
        ),
        ...emails.map((v) => `- ${c.email}: ${esc(v)} ${cite}`),
        ...ch.addresses.map((v) => `- ${c.address}: ${esc(v)} ${cite}`),
      );
      const hours = optionalObject(ch.connectionHours);
      const own =
        Array.isArray(hours.hours) && hours.hours.length
          ? hours
          : optionalObject(ch.channelHours);
      if (Array.isArray(own.hours) && own.hours.length)
        chunks.push(
          `- ${c.hours}: ${["See the published schedule and exceptions", "Katso julkaistu aikataulu ja poikkeukset", "Se publicerat schema och undantag", "Смотрите опубликованное расписание и исключения"][["en", "fi", "sv", "ru"].indexOf(language)]} ${cite}`,
        );
      if (ch.links.length)
        chunks.push(
          `- ${["Website details", "Verkkosivun tiedot", "Webbplatsinformation", "Информация о сайте"][["en", "fi", "sv", "ru"].indexOf(language)]}: ${cite}`,
        );
      if (
        !ch.phones.length &&
        !emails.length &&
        !ch.addresses.length &&
        !ch.links.length
      )
        chunks.push(c.noContact + " " + cite);
    }
    if (!contact.channels.length) {
      sources.push({
        url: `https://www.suomi.fi/services/${service.service_id}`,
        version: service.build_id,
        period: new Date(service.published_at).toISOString().slice(0, 10),
      });
      chunks.push(
        `${c.noContact} [${sources.length}](#source-${sources.length})`,
      );
    }
    sections.push(chunks.join("\n\n"));
  }
  return {
    markdown: [
      heading,
      ...sections,
      shortlist.truncated ||
      shortlist.candidates.length > 2 ||
      contacts.some(
        (contact) => contact.truncated || contact.channels.length > 1,
      )
        ? c.more
        : "",
      c.notes.services,
    ]
      .filter(Boolean)
      .join("\n\n"),
    sources,
  };
}
