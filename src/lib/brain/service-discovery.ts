import type { Client } from "pg";
import regions from "../ptv/area-labels.json";
import { publicSelection, type PublicSelection } from "./public-chat-contract";
export type ServiceCandidate = {
  service_id: string;
  name: string;
  build_id: string;
  published_at: string;
  summary: string;
  conditions: string;
  evidence?: string;
  source_language?: string;
  source_url?: string;
  source_published_at?: string;
  fingerprint?: string;
  index_status?: string;
  municipality_match?: boolean;
};
export type ServiceShortlist = {
  candidates: ServiceCandidate[];
  truncated: boolean;
};
export type ServiceReviewer = (
  selection: PublicSelection,
  candidates: ServiceCandidate[],
) => Promise<unknown>;
// Reviewed vocabulary aliases, not question templates. Unknown terms stay literal.
const serviceVocabulary: Record<string, string> = {
  library: "kirjasto",
  libraries: "kirjasto",
  bibliotek: "kirjasto",
  библиотека: "kirjasto",
  vet: "eläinlääk",
  veterinary: "eläinlääk",
  veterinarian: "eläinlääk",
  veterinär: "eläinlääk",
  veterinaari: "eläinlääk",
  djursjukvård: "eläinlääk",
  "eläinhoidon palvelut": "eläinlääk",
  ветеринар: "eläinlääk",
  dentist: "hammashoito",
  dental: "hammashoito",
  tandläkare: "hammashoito",
  tandvård: "suun tervey",
  стоматолог: "hammashoito",
  daycare: "varhaiskasvatus",
  childcare: "varhaiskasvatus",
  dagvård: "varhaiskasvatus",
  "детский сад": "varhaiskasvatus",
  employment: "työllis",
  jobseeker: "työnhak",
  arbetsförmedling: "työllis",
  arbetssökande: "työnhak",
  трудоустройство: "työllis",
  "emergency care": "päivystys",
  akutvård: "päivystys",
  "неотложная помощь": "päivystys",
  tax: "verotus",
  skatt: "verotus",
  налоги: "verotus",
};
export function serviceTerms(detail: string) {
  const terms = [
    ...new Set(
      detail
        .split("|")
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  ];
  if (
    !terms.length ||
    terms.length > 3 ||
    terms.some((t) => t.length < 3 || t.length > 60) ||
    detail.length > 100
  )
    throw Error("PLAN");
  return [
    ...new Set(terms.map((t) => serviceVocabulary[t.toLowerCase()] ?? t)),
  ].map((t) => "%" + t.replace(/[\\%_]/g, "\\$&") + "%");
}
export function serviceSearchPlan(raw: Record<string, unknown>) {
  const p = publicSelection(raw);
  if (p.topic !== "services") throw Error("PLAN");
  const area = p.areas[0].slice(2),
    region = regions["region-codes"].find(
      (r) => r.isValid && r.municipalities.includes(area),
    );
  const counties = regions["wellbeing-services-county-codes"]
    .filter((r) => r.isValid && r.municipalities.includes(area))
    .map((r) => r.code);
  return {
    text: `WITH candidates AS MATERIALIZED (
 SELECT service_id,name,build_id,published_at,($3=ANY(municipalities)) AS local_match,(name ILIKE ANY($1::text[])) AS name_match,(area_type='LimitedArea') AS limited_match
 FROM brain.service_directory
 WHERE search_text ILIKE ANY($1::text[]) AND (area_type='WholeCountry' OR (area_type='WholeCountryExceptAland' AND $2<>'21') OR $3=ANY(municipalities) OR $2=ANY(regions) OR counties && $4::text[])
 ORDER BY ($3=ANY(municipalities)) DESC,(area_type='LimitedArea') DESC,length(name),name,service_id LIMIT 13
 ) SELECT c.service_id,left(c.name,200) AS name,c.build_id,c.published_at,
 left(coalesce(s.content#>>'{languageVersions,fi,summary}',s.content#>>'{languageVersions,en,summary}',s.content#>>'{languageVersions,sv,summary}',''),700) AS summary,
 left(coalesce(s.content#>>'{languageVersions,fi,conditions}',s.content#>>'{languageVersions,en,conditions}',s.content#>>'{languageVersions,sv,conditions}',''),500) AS conditions
 FROM candidates c LEFT JOIN LATERAL (SELECT content FROM brain.service_content WHERE entity='service' AND content_id=c.service_id AND build_id=c.build_id LIMIT 1) s ON true ORDER BY c.local_match DESC,c.limited_match DESC,length(c.name),c.name,c.service_id`,
    values: [serviceTerms(p.detail), region?.code ?? "", area, counties],
  };
}
export async function findServiceCandidates(
  db: Pick<Client, "query">,
  p: PublicSelection,
): Promise<ServiceShortlist> {
  const plan = serviceSearchPlan(p),
    result = await db.query(plan.text, plan.values);
  return {
    candidates: result.rows.slice(0, 12) as ServiceCandidate[],
    truncated: result.rows.length > 12,
  };
}
export function checkedServiceChoice(
  raw: unknown,
  candidates: ServiceCandidate[],
): ServiceCandidate[] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("INVALID_SERVICE_CHOICE");
  const p = raw as Record<string, unknown>;
  if (
    Object.keys(p).some((k) => !["ids", "need"].includes(k)) ||
    (p.need !== undefined &&
      (typeof p.need !== "string" || p.need.length > 160)) ||
    !Array.isArray(p.ids) ||
    p.ids.length > 2 ||
    new Set(p.ids).size !== p.ids.length ||
    p.ids.some(
      (id) =>
        typeof id !== "string" || !candidates.some((c) => c.service_id === id),
    )
  )
    throw Error("INVALID_SERVICE_CHOICE");
  return p.ids.map((id) => candidates.find((c) => c.service_id === id)!);
}

/** Reuse a referred-to published service for contact-only follow-ups, not new needs. */
export function previousServiceChoice(
  question: string,
  previousAnswer: string | undefined,
  current:
    | { topic: string; areas?: readonly string[]; detail?: string }
    | null
    | undefined,
  selection: PublicSelection,
  candidates: ServiceCandidate[],
) {
  if (
    !previousAnswer ||
    current?.topic !== "services" ||
    current.detail !== selection.detail ||
    current.areas?.join() !== selection.areas.join()
  )
    return undefined;
  const q = question.toLowerCase();
  if (
    q.length > 180 ||
    !/(contact|phone|telephone|address|opening hours|yhtey|puhelin|osoite|aukiolo|kontakt|telefon|adress|öppettid|связ|телефон|адрес|часы работы)/u.test(
      q,
    )
  )
    return undefined;
  // Titles are not identities: many municipalities publish the same service name.
  // A browser-supplied reference is only a hint; intersect it with this scoped,
  // current-build shortlist. Without an exact citation, request a fresh review.
  const cited = new Set(
    [
      ...previousAnswer.matchAll(
        /https:\/\/www\.suomi\.fi\/services\/([a-f0-9-]{36})(?=[)#?\s]|$)/gi,
      ),
    ].map((m) => m[1].toLowerCase()),
  );
  const ids = candidates
    .filter((c) => cited.has(c.service_id))
    .map((c) => c.service_id)
    .slice(0, 2);
  return ids.length ? { ids } : undefined;
}

export function isServiceContactFollowup(question: string) {
  const q = question.toLowerCase().trim();
  const contact =
    /(contact|phone|telephone|address|opening hours|yhtey|puhelin|osoite|aukiolo|kontakt|telefon|adress|öppettid|связ|телефон|адрес|часы работы)/u.test(
      q,
    );
  return (
    q.length <= 180 &&
    contact &&
    (/\b(them|their|there|those|heihin|heidän|niihin|niiden|sen|dem|deras|dit)\b/u.test(
      q,
    ) ||
      /(ними|них|их|туда)/u.test(q) ||
      /^(phone|address|opening hours|puhelinnumero|osoite|aukioloajat|telefonnummer|adress|öppettider|телефон|адрес|часы работы)[?!. ]*$/u.test(
        q,
      ))
  );
}

/** Resolve only complete, contact-only references. Other wording still goes to the planner. */
export function contactFollowupSelection(question: string, current: unknown) {
  const q = question
    .toLowerCase()
    .trim()
    .replace(/[?!.]+$/u, "")
    .trim();
  const pure =
    /^(?:(?:how (?:do|can) i |can i )?contact them|their (?:address|phone number|opening hours)|phone|address|opening hours|miten saan heihin yhteyden|heidän (?:osoite|puhelinnumero|aukioloajat)|puhelinnumero|osoite|aukioloajat|hur kontaktar jag dem|deras (?:adress|telefonnummer|öppettider)|telefonnummer|adress|öppettider|как с ними связаться|их (?:адрес|телефон)|телефон|адрес|часы работы)$/u.test(
      q,
    );
  if (!pure) return undefined;
  try {
    if (!current || typeof current !== "object" || Array.isArray(current))
      return undefined;
    const selection = publicSelection(current as Record<string, unknown>);
    return selection.topic === "services" ? selection : undefined;
  } catch {
    return undefined;
  }
}

/** Small retrieval cards are previews only; selected originals require a second review. */
export function serviceReviewCards(candidates: ServiceCandidate[]) {
  if (candidates.length > 12) throw Error("PTV_REVIEW_INPUT_BOUND");
  function clip(text: string | undefined, limit: number) {
    let value = "";
    for (const c of text ?? "") {
      if (Buffer.byteLength(value + c) > limit) break;
      value += c;
    }
    return value;
  }
  return candidates.map((c) => ({
    id: c.service_id,
    name: clip(c.name, 100),
    summary: clip(c.summary, 220),
    conditions: clip(c.conditions, 100),
    passage: clip(c.evidence, 130),
    sourceLanguage: c.source_language,
    municipalityListed: c.municipality_match,
    previewOnly: true,
  }));
}
