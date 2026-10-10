import {
  ageIndicators,
  languageIndicators,
  type DemographicKind,
} from "./indicators";
export type DemographicSnapshot = {
  kind: DemographicKind;
  versionId: string;
  sourceMode: string;
  sourceUpdatedAt: string;
  retrievedAt: string;
  lastCheckedAt: string | null;
  years: string[];
  areas: Record<string, Record<string, Array<string | null>>>;
};
export const demographicLayers = [
  ...ageIndicators.map((i) => ({
    id: "age:" + i.code,
    kind: "age" as const,
    code: i.code,
    label: i.label + " (% of residents)",
    thresholds: i.code === "vaesto_15_64_p" ? [50, 60, 70] : [10, 20, 30],
  })),
  ...languageIndicators.map((i) => ({
    id: "language:" + i.code,
    kind: "language" as const,
    code: i.code,
    label: i.label + " (% of residents)",
    thresholds: i.code === "vaesto_kieli_se" ? [1, 5, 10] : [10, 25, 50],
  })),
];
export function demographicValue(
  snapshot: DemographicSnapshot | null,
  area: string,
  year: string,
  code: string,
) {
  if (!snapshot) return null;
  const index = snapshot.years.indexOf(year);
  return index < 0 ? null : (snapshot.areas[area]?.[code]?.[index] ?? null);
}
export function demographicShare(
  snapshot: DemographicSnapshot | null,
  area: string,
  year: string,
  code: string,
): number | null {
  const value = demographicValue(snapshot, area, year, code);
  if (value === null || !snapshot) return null;
  if (snapshot.kind === "age") return Number(value);
  const total = demographicValue(snapshot, area, year, "vaerak-vaesto");
  if (total === null || Number(total) === 0) return null;
  return (100 * Number(value)) / Number(total);
}
export function shareBand(value: number | null, thresholds: number[]) {
  if (value === null) return 0;
  return 1 + thresholds.filter((t) => value >= t).length;
}
