import type { SafetyScope } from "./safety";
import type { EconomyScope } from "./economy";
import type { OriginScope } from "./origins";
import { measureCodes, type DemographicKind } from "./indicators";
import boundaries from "./municipalities-2026.json";
export const municipalityJob = "statfin-municipalities-import";
export type PopulationScope =
  | "national"
  | "municipalities"
  | "languages"
  | SafetyScope
  | EconomyScope
  | DemographicKind
  | OriginScope;
export const municipalityCodes = [
  "SSS",
  ...boundaries.areas.map((a) => a.code),
];
export const endpoint =
  "https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/vaerak/11ra.px";
export const sourceUrl =
  "https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11ra.px/";
export const area = "alue_23_20260101";
export const measure = "contentscode";
export const time = "timeperiod_y";
export const importJob = "statfin-population-import";
export type SourceMode = "fixture" | "live";
export function datasetKey(
  mode: SourceMode,
  scope: PopulationScope = "national",
) {
  const key =
    scope === "national"
      ? "population-fi"
      : scope === "municipalities"
        ? "population-municipalities-2026"
        : scope + "-municipalities-2026";
  return mode === "live" ? key : key + "-fixture";
}
export function object(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v))
    throw new Error("SCHEMA_CHANGED");
  return v as Record<string, unknown>;
}
export function strings(v: unknown): string[] {
  if (!Array.isArray(v) || !v.every((x) => typeof x === "string"))
    throw new Error("SCHEMA_CHANGED");
  return v;
}
export function plan(metadata: unknown, scope: PopulationScope = "national") {
  const areas = scope === "national" ? ["SSS"] : municipalityCodes;
  const measures = measureCodes(scope);
  const variables = object(metadata).variables;
  if (!Array.isArray(variables) || variables.length !== 3)
    throw new Error("SCHEMA_CHANGED");
  const entries = variables.map(object);
  if (new Set(entries.map((v) => v.code)).size !== 3)
    throw new Error("SCHEMA_CHANGED");
  const values = (code: string) =>
    strings(entries.find((v) => v.code === code)?.values);
  if (
    !areas.every((code) => values(area).includes(code)) ||
    !measures.every((code) => values(measure).includes(code))
  )
    throw new Error("SCHEMA_CHANGED");
  const years = values(time)
    .filter((v) => /^\d{4}$/.test(v) && Number(v) >= 2020)
    .sort();
  if (
    years.length < 6 ||
    years.length > 20 ||
    years.some(
      (v, i) =>
        Number(v) !== 2020 + i || Number(v) >= new Date().getUTCFullYear(),
    )
  )
    throw new Error("PERIOD_POLICY");
  return {
    years,
    areas,
    measures,
    query: {
      query: [
        { code: area, selection: { filter: "item", values: areas } },
        {
          code: measure,
          selection: { filter: "item", values: measures },
        },
        { code: time, selection: { filter: "item", values: years } },
      ],
      response: { format: "json-stat2" },
    },
  };
}
