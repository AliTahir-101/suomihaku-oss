export type PopulationRow = {
  areaCode: string;
  period: string;
  value: string | null;
};
export type PopulationSnapshot = {
  versionId: string;
  sourceMode: string;
  sourceUpdatedAt: string;
  retrievedAt: string;
  lastCheckedAt: string | null;
  rows: PopulationRow[];
};
export function change(
  current: string | null | undefined,
  previous: string | null | undefined,
) {
  if (current == null || previous == null) return null;
  const a = Number(current),
    b = Number(previous);
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < 0 || b < 0)
    return null;
  return { absolute: a - b, percent: b === 0 ? null : (100 * (a - b)) / b };
}
export function periodRows(rows: PopulationRow[], code: string) {
  return rows
    .filter((r) => r.areaCode === code)
    .sort((a, b) => a.period.localeCompare(b.period));
}
export function growthBand(value: number | null) {
  return value === null
    ? 0
    : value < -2
      ? 1
      : value < 0
        ? 2
        : value < 2
          ? 3
          : 4;
}
export const growthLabels = [
  "Unavailable",
  "Below -2%",
  "-2% to below 0%",
  "0% to below 2%",
  "2% or more",
];
