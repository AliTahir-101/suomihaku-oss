export const ptvJob = "ptv-helsinki-import";
export const ptvEndpoint =
  "https://api-gw.palvelutietovaranto.suomi.fi/api/v12/service/search";
export const ptvScope = "helsinki-en-v1";
export type PtvMode = "fixture" | "live";
export function ptvKey(mode: PtvMode) {
  return ptvScope + (mode === "fixture" ? "-fixture" : "");
}
export function ptvQuery(page: number) {
  if (!Number.isInteger(page) || page < 1 || page > 10)
    throw Error("PTV_PAGE_BUDGET");
  const url = new URL(ptvEndpoint);
  for (const [key, value] of Object.entries({
    page: String(page),
    pageSize: "100",
    areaType: "LimitedArea",
    municipalities: "091",
    municipalitiesMatch: "any",
    languageVersions: "en",
    languageVersionsMatch: "any",
  }))
    url.searchParams.set(key, value);
  return url;
}
export type ServiceRecord = {
  contentId: string;
  organizationId: string;
  name: string;
  summary: string | null;
  description: string | null;
  instructions: string | null;
  conditions: string | null;
  chargeType: string | null;
  chargeInformation: string | null;
  serviceType: string;
  publishedAt: string | null;
  serviceLanguages: string[];
  classifications: {
    targetGroups: string[];
    lifeEvents: string[];
    serviceClasses: string[];
    ontologyTerms: string[];
  };
  municipalities: string[];
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function obj(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v))
    throw Error("PTV_SCHEMA");
  return v as Record<string, unknown>;
}
function text(v: unknown, max = 60000): string | null {
  if (v === null) return null;
  if (typeof v !== "string" || v.length > max) throw Error("PTV_SCHEMA");
  return v;
}
function list(v: unknown): string[] {
  if (
    !Array.isArray(v) ||
    v.length > 1000 ||
    v.some((x) => typeof x !== "string" || x.length > 1000)
  )
    throw Error("PTV_SCHEMA");
  return v;
}
function id(v: unknown) {
  if (typeof v !== "string" || !uuid.test(v)) throw Error("PTV_SCHEMA");
  return v.toLowerCase();
}
export function normalizeService(input: unknown): ServiceRecord {
  const s = obj(input),
    lang = obj(obj(s.languageVersions).en),
    area = obj(s.area);
  const municipalities = list(area.municipalities);
  if (
    area.areaType !== "LimitedArea" ||
    !municipalities.includes("091") ||
    municipalities.some((c) => !/^\d{3}$/.test(c))
  )
    throw Error("PTV_SCOPE");
  const name = text(lang.name, 1000);
  if (!name?.trim()) throw Error("PTV_SCHEMA");
  if (
    ![
      "Service",
      "ProfessionalQualification",
      "PermitOrOtherObligation",
    ].includes(String(s.serviceType))
  )
    throw Error("PTV_SCHEMA");
  const charge = text(s.chargeType, 20);
  if (charge !== null && !["Free", "Charged"].includes(charge))
    throw Error("PTV_SCHEMA");
  const published = text(s.publishedAt, 40);
  if (published !== null && !Number.isFinite(Date.parse(published)))
    throw Error("PTV_SCHEMA");
  return {
    contentId: id(s.contentId),
    organizationId: id(s.organizationContentId),
    name,
    summary: text(lang.summary, 10000),
    description: text(lang.description),
    instructions: text(lang.userInstructions),
    conditions: text(lang.conditions),
    chargeType: charge,
    chargeInformation: text(lang.chargeTypeAdditionalInformation),
    serviceType: String(s.serviceType),
    publishedAt: published,
    serviceLanguages: list(s.serviceLanguages),
    classifications: {
      targetGroups: list(s.targetGroups),
      lifeEvents: list(s.lifeEvents),
      serviceClasses: list(s.serviceClasses),
      ontologyTerms: list(s.ontologyTerms),
    },
    municipalities,
  };
}
export function decodeServicePage(input: unknown, page: number) {
  const root = obj(input);
  if (
    root.page !== page ||
    root.pageSize !== 100 ||
    !Number.isInteger(root.totalItems) ||
    Number(root.totalItems) < 1 ||
    Number(root.totalItems) > 1000 ||
    root.totalPages !== Math.ceil(Number(root.totalItems) / 100) ||
    !Array.isArray(root.items) ||
    root.items.length !==
      Math.min(100, Number(root.totalItems) - (page - 1) * 100)
  )
    throw Error("PTV_PAGINATION");
  return {
    totalItems: Number(root.totalItems),
    totalPages: Number(root.totalPages),
    items: root.items.map(normalizeService),
  };
}
export function publicServiceUrl(id: string) {
  if (!uuid.test(id)) throw Error("PTV_SCHEMA");
  return "https://www.suomi.fi/services/" + id;
}
