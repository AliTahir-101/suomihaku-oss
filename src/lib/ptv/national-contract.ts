import { createHash } from "node:crypto";
import { canonical } from "../statistics/jsonstat";
import type { Prisma } from "@prisma/client";
export const nationalJob = "ptv-finland-import";
export const entities = [
  "organization",
  "general-description",
  "service",
  "service-channel",
  "connection",
] as const;
export type Entity = (typeof entities)[number];
export const nationalKey = (mode: "fixture" | "live") => "finland-v1-" + mode;
export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("PTV_SCHEMA");
  return value as Record<string, unknown>;
}
export function optionalObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
export function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}
export function strings(value: unknown): string[] {
  if (
    !Array.isArray(value) ||
    value.length > 1000 ||
    value.some((v) => typeof v !== "string" || v.length > 1000)
  )
    throw Error("PTV_SCHEMA");
  return value as string[];
}
export function uuid(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
      value,
    )
  )
    throw Error("PTV_ID");
  return value.toLowerCase();
}
export function localized(value: unknown, locale = "en") {
  const versions = optionalObject(value);
  for (const language of [
    ...new Set([locale, "en", "fi", "sv", "se", "smn", "sms"]),
  ]) {
    const v = versions[language];
    if (v && typeof v === "object" && !Array.isArray(v))
      return { language, value: object(v) };
  }
  return { language: "", value: {} as Record<string, unknown> };
}
export function nationalQuery(entity: Entity, page: number) {
  if (
    !entities.includes(entity) ||
    !Number.isInteger(page) ||
    page < 1 ||
    page > 5000
  )
    throw Error("PTV_QUERY");
  return new URL(
    "https://api-gw.palvelutietovaranto.suomi.fi/api/v12/" +
      entity +
      "/search?page=" +
      page +
      "&pageSize=100",
  );
}
export function normalizeEntity(entity: Entity, input: unknown) {
  const raw = object(input);
  const serviceId = entity === "connection" ? uuid(raw.serviceContentId) : null;
  const channelId =
    entity === "connection" ? uuid(raw.serviceChannelContentId) : null;
  const contentId =
    entity === "connection" ? serviceId + "/" + channelId : uuid(raw.contentId);
  const organizationId =
    entity === "service" || entity === "service-channel"
      ? uuid(raw.organizationContentId)
      : null;
  const versions = object(raw.languageVersions);
  const chosen = localized(versions);
  // PTV v12 can publish identity/coverage records with no language versions.
  // Retain the record and expose the missing title rather than dropping the page.
  const area = optionalObject(raw.area);
  const areaType = text(area.areaType);
  if (
    entity === "service" &&
    !["LimitedArea", "WholeCountry", "WholeCountryExceptAland"].includes(
      areaType,
    )
  )
    throw Error("PTV_AREA");
  return {
    entity,
    contentId,
    organizationId,
    serviceId,
    channelId,
    name:
      text(chosen.value.name).trim() ||
      (entity === "connection"
        ? "Service connection"
        : "Source title unavailable"),
    searchText: Object.keys(versions)
      .sort()
      .map((language) => text(optionalObject(versions[language]).name))
      .join(" "),
    areaType,
    municipalities:
      areaType === "LimitedArea" ? strings(area.municipalities) : [],
    regions:
      areaType === "LimitedArea"
        ? strings(
            entity === "organization" && raw.organizationType === "Municipality"
              ? []
              : area.regions,
          )
        : [],
    counties:
      areaType === "LimitedArea"
        ? strings(
            entity === "organization" && raw.organizationType === "Municipality"
              ? []
              : area.wellbeingServicesCounties,
          )
        : [],
    payload: raw as Prisma.InputJsonObject,
  };
}
export function decodeNationalPage(
  entity: Entity,
  input: unknown,
  page: number,
) {
  const raw = object(input),
    pagination = raw;
  const total = pagination.totalItems,
    pages = pagination.totalPages;
  if (
    !Number.isInteger(total) ||
    (total as number) < 0 ||
    (total as number) > 500000 ||
    !Number.isInteger(pages) ||
    pages !== Math.ceil((total as number) / 100) ||
    pagination.page !== page ||
    pagination.pageSize !== 100 ||
    !Array.isArray(raw.items) ||
    raw.items.length !==
      Math.min(100, Math.max(0, (total as number) - (page - 1) * 100))
  )
    throw Error("PTV_PAGINATION");
  const records = raw.items.map((v) => normalizeEntity(entity, v));
  const unique = new Map<string, (typeof records)[number]>();
  for (const record of records) {
    const previous = unique.get(record.contentId);
    if (
      previous &&
      nationalContent(previous.payload) !== nationalContent(record.payload)
    )
      throw Error("PTV_CHANGED_DURING_RUN");
    unique.set(record.contentId, record);
  }
  return {
    total: total as number,
    pages: pages as number,
    records: [...unique.values()],
  };
}
export function safeWebUrl(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 2048) return null;
  try {
    const u = new URL(input);
    return ["https:", "http:"].includes(u.protocol) &&
      !u.username &&
      !u.password
      ? u.href
      : null;
  } catch {
    return null;
  }
}

// PTV beta remigration changes this transport provenance timestamp even when
// every published field is unchanged. Keep it in payloads, but exclude only
// this top-level field from content stability checks. Publisher dates remain.
export function nationalPageHash(part: ReturnType<typeof decodeNationalPage>) {
  const records = part.records.map((record) => {
    const payload = { ...record.payload };
    delete payload.migratedAt;
    return { ...record, payload };
  });
  return (
    "content-v1:" +
    createHash("sha256")
      .update(canonical({ ...part, records }))
      .digest("hex")
  );
}

export function nationalContent(payload: unknown) {
  const content = { ...object(payload) };
  delete content.migratedAt;
  return canonical(content);
}
export function nationalChangesQuery(
  entity: Entity,
  kind: "published" | "archived",
  since: Date,
  page = 1,
) {
  const url = nationalQuery(entity, page);
  if (kind === "archived")
    url.pathname = url.pathname.replace(/search$/, "archived");
  url.searchParams.set(
    kind === "published" ? "publishedAtOrAfter" : "archivedAtOrAfter",
    since.toISOString(),
  );
  return url;
}
export function assertNoNationalChanges(input: unknown) {
  const page = object(input);
  if (
    page.page !== 1 ||
    page.pageSize !== 100 ||
    !Number.isInteger(page.totalItems) ||
    (page.totalItems as number) < 0 ||
    page.totalPages !== Math.ceil((page.totalItems as number) / 100) ||
    !Array.isArray(page.items) ||
    page.items.length !== Math.min(100, page.totalItems as number)
  )
    throw Error("PTV_PAGINATION");
  if (page.totalItems !== 0) throw Error("PTV_CHANGED_DURING_RUN");
}

export function archivedIdentity(entity: Entity, input: unknown) {
  const item = object(input);
  if (entity !== "connection") return uuid(item.contentId);
  try {
    if ("serviceContentId" in item || "serviceChannelContentId" in item)
      return (
        uuid(item.serviceContentId) + "/" + uuid(item.serviceChannelContentId)
      );
    const pair =
      typeof item.contentId === "string" ? item.contentId.split("/") : [];
    if (pair.length === 2) return uuid(pair[0]) + "/" + uuid(pair[1]);
  } catch {
    throw Error("PTV_SCHEMA");
  }
  throw Error("PTV_SCHEMA");
}

export function decodeArchivedPage(
  entity: Entity,
  input: unknown,
  page: number,
) {
  const raw = object(input);
  if (
    !Number.isInteger(raw.totalItems) ||
    (raw.totalItems as number) < 0 ||
    (raw.totalItems as number) > 500000 ||
    raw.page !== page ||
    raw.pageSize !== 100 ||
    raw.totalPages !== Math.ceil((raw.totalItems as number) / 100) ||
    !Array.isArray(raw.items) ||
    raw.items.length !==
      Math.min(100, Math.max(0, (raw.totalItems as number) - (page - 1) * 100))
  )
    throw Error("PTV_PAGINATION");
  return {
    total: raw.totalItems as number,
    pages: raw.totalPages as number,
    ids: raw.items.map((item) => archivedIdentity(entity, item)),
  };
}
