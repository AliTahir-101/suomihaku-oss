import { area } from "./catalogue";
import type { SourceMode } from "./catalogue";
import { ageIndicators, languageIndicators } from "./indicators";
import { change } from "./dashboard";

export const comparisonMetrics = [
  {
    code: "vaerak-vaesto",
    label: "Population",
    unit: "people",
    kind: "municipalities",
  },
  {
    code: "growth",
    label: "Annual population growth",
    unit: "percent",
    kind: "municipalities",
  },
  {
    code: "net-change",
    label: "Annual net population change",
    unit: "people",
    kind: "municipalities",
  },
  ...ageIndicators.map((x) => ({ ...x, unit: "percent", kind: "age" })),
  ...languageIndicators.map((x) => ({
    ...x,
    unit: "percent",
    kind: "language",
  })),
] as const;
export type ComparisonKind = "municipalities" | "age" | "language";
export type ComparisonCell = { value: string | null; status: string };
export type ComparisonRow = ComparisonCell & {
  areaCode: string;
  period: string;
  measureCode: string;
};
export type ComparisonSnapshot = {
  kind: ComparisonKind;
  versionId: string;
  sourceMode: SourceMode;
  classification: string;
  sourceUpdatedAt: string;
  retrievedAt: string;
  rows: ComparisonRow[];
};
export function compatibleClassification(value: unknown) {
  return value === area;
}
export function comparisonAreas(
  input: string | undefined,
  allowed: ReadonlySet<string>,
) {
  const values = [...new Set((input ?? "KU091,KU837").split(","))];
  if (
    values.length < 2 ||
    values.length > 4 ||
    values.some((v) => !allowed.has(v))
  )
    return null;
  return values;
}
export function commonComparisonYears(
  snapshots: ComparisonSnapshot[],
  codes: string[],
) {
  if (
    snapshots.length !== 3 ||
    new Set(snapshots.map((s) => s.kind)).size !== 3 ||
    new Set(snapshots.map((s) => s.sourceMode)).size !== 1 ||
    snapshots.some((s) => !compatibleClassification(s.classification))
  )
    return [];
  const sets = snapshots.flatMap((s) =>
    codes.map(
      (code) =>
        new Set(s.rows.filter((r) => r.areaCode === code).map((r) => r.period)),
    ),
  );
  return [...(sets[0] ?? [])]
    .filter((year) => /^\d{4}$/.test(year) && sets.every((s) => s.has(year)))
    .sort();
}
export function comparisonValue(
  snapshot: ComparisonSnapshot,
  code: string,
  year: string,
  metric: string,
): ComparisonCell {
  const row = (measure: string, period = year) =>
    snapshot.rows.find(
      (r) =>
        r.areaCode === code && r.period === period && r.measureCode === measure,
    );
  const usable = (r: ComparisonRow | undefined) =>
    r?.value != null &&
    ["observed", "preliminary"].includes(r.status) &&
    Number.isFinite(Number(r.value)) &&
    Number(r.value) >= 0 &&
    (snapshot.kind === "age"
      ? Number(r.value) <= 100
      : Number.isSafeInteger(Number(r.value)));
  if (metric === "growth" || metric === "net-change") {
    const now = row("vaerak-vaesto"),
      before = row("vaerak-vaesto", String(Number(year) - 1));
    if (!usable(now) || !usable(before))
      return { value: null, status: "missing" };
    const result = change(now!.value, before!.value);
    return {
      value:
        result == null
          ? null
          : metric === "net-change"
            ? String(result.absolute)
            : result.percent == null
              ? null
              : String(result.percent),
      status:
        now!.status === "preliminary" || before!.status === "preliminary"
          ? "preliminary"
          : "derived",
    };
  }
  const found = row(metric);
  if (!usable(found))
    return {
      value: null,
      status: found?.status === "suppressed" ? "suppressed" : "missing",
    };
  if (snapshot.kind === "language") {
    const total = row("vaerak-vaesto");
    if (
      !usable(total) ||
      Number(total!.value) <= 0 ||
      Number(found!.value) > Number(total!.value)
    )
      return { value: null, status: "missing" };
    return {
      value: String((100 * Number(found!.value)) / Number(total!.value)),
      status:
        found!.status === "preliminary" || total!.status === "preliminary"
          ? "preliminary"
          : "derived",
    };
  }
  return { value: found!.value, status: found!.status };
}

/** Avoid rounding a real, nonzero share or change to zero. */
export function comparisonPercent(value: number, locale: string): string {
  const number = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  if (value > 0 && value < 0.1) return `<${number.format(0.1)}%`;
  if (value < 0 && value > -0.1) return `>${number.format(-0.1)}%`;
  return `${number.format(value)}%`;
}
