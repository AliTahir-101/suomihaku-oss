import {
  comparisonValue,
  comparisonLanguageValue,
  comparisonMetrics,
  type ComparisonSnapshot,
  type NamedLanguageRow,
} from "./comparison";
import type { EconomySnapshot } from "./read-economy";

export type ExportRow = {
  section: string;
  municipality_code: string;
  municipality: string;
  period: string;
  measure: string;
  measure_label?: string;
  value: string | null;
  unit: string;
  status: string;
  classification: string;
  source: string;
  source_updated: string;
  snapshot: string;
  data_mode: string;
  note: string;
};
const statfin = (table: string, group = "vaerak") =>
  `https://pxdata.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__${group}/${table}.px/`;
export function peopleExport(input: {
  codes: string[];
  names: Record<string, string>;
  year: string;
  measures: string[];
  languages: string[];
  snapshots: ComparisonSnapshot[];
  languageRows: NamedLanguageRow[];
  languageSource: {
    versionId: string;
    sourceUpdatedAt: string;
    catalogue?: { code: string; label: string }[];
  } | null;
  ready: boolean;
  services: {
    publishedAt: string;
    counts: { code: string; count: number }[];
  } | null;
}): ExportRow[] {
  const rows: ExportRow[] = [];
  const measures = [
    ...new Set(
      input.measures.flatMap((m) =>
        m === "vaerak-vaesto" ? [m, "growth", "net-change"] : [m],
      ),
    ),
  ];
  for (const code of input.codes) {
    const base = {
      municipality_code: code,
      municipality: input.names[code] ?? code,
      period: input.year,
      classification: "2026 municipality boundaries",
    };
    for (const metric of comparisonMetrics.filter((m) =>
      measures.includes(m.code),
    )) {
      const s = input.snapshots.find((s) => s.kind === metric.kind);
      const cell =
        input.ready && s
          ? comparisonValue(s, code, input.year, metric.code)
          : { value: null, status: "unavailable" };
      rows.push({
        ...base,
        section: "population",
        measure: metric.code,
        measure_label: metric.label,
        ...cell,
        unit: metric.unit,
        source: statfin("11ra"),
        source_updated: s?.sourceUpdatedAt ?? "",
        snapshot: s?.versionId ?? "",
        data_mode: s?.sourceMode ?? "unknown",
        note: "Statistics Finland, CC BY 4.0. Growth is annual population change, not arrivals. Blank is not zero.",
      });
    }
    for (const language of input.languages) {
      const cell = comparisonLanguageValue(
        input.ready ? input.languageRows : [],
        code,
        input.year,
        language,
      );
      for (const [suffix, val, unit] of [
        ["count", cell.count, "people"],
        ["share", cell.share, "percent"],
        ["share_change", cell.change, "percentage points vs previous year"],
      ] as const) {
        rows.push({
          ...base,
          section: "mother_tongue",
          measure: `${language}:${suffix}`,
          measure_label: `Registered mother tongue: ${input.languageSource?.catalogue?.find((l) => l.code === language)?.label ?? language} (${suffix})`,
          value: val === null ? null : String(val),
          unit,
          status:
            val === null
              ? cell.status === "suppressed"
                ? "suppressed"
                : "unavailable"
              : suffix === "count"
                ? cell.status
                : "derived",
          source: statfin("11rm"),
          source_updated: input.languageSource?.sourceUpdatedAt ?? "",
          snapshot: input.languageSource?.versionId ?? "",
          data_mode: input.snapshots[0]?.sourceMode ?? "unknown",
          note: "Registered mother tongue, not nationality or all languages spoken. Statistics Finland, CC BY 4.0.",
        });
      }
    }
    const service = input.services?.counts.find((c) => c.code === code);
    rows.push({
      ...base,
      section: "services",
      period: input.services?.publishedAt ?? "",
      measure: "current_service_listings",
      measure_label: "Current service listings covering the municipality",
      value: service ? String(service.count) : null,
      unit: "listings",
      status: service ? "observed" : "unavailable",
      classification: "Current service coverage",
      source: "https://www.suomi.fi/services",
      source_updated: input.services?.publishedAt ?? "",
      snapshot: input.services?.publishedAt ?? "",
      data_mode: input.snapshots[0]?.sourceMode ?? "unknown",
      note: "PTV, CC BY 4.0. Includes regional and nationwide services. Not historical provision, facilities or a quality rating.",
    });
  }
  return rows;
}
export function economyExport(
  snapshots: EconomySnapshot[],
  codes: string[],
  names: Record<string, string>,
  metric: string,
  room: string,
  quarter: string,
): ExportRow[] {
  const result: ExportRow[] = [];
  for (const scope of ["employment", "rents", "rent-distribution"] as const) {
    const s = snapshots.find((s) => s.scope === scope);
    const periods =
      scope === "employment"
        ? s?.periods.length
          ? s.periods
          : [""]
        : [quarter];
    const measures =
      scope === "employment"
        ? [metric]
        : (scope === "rents"
            ? ["asvu_keskineliovuokra"]
            : ["asvu_q1", "asvu_mediaani", "asvu_q3"]
          ).map((m) => `${m}:rooms-${room}`);
    for (const code of codes)
      for (const period of periods)
        for (const measure of measures) {
          const r = s?.rows.find(
            (r) =>
              r.areaCode === code &&
              r.period === period &&
              r.measureCode === measure,
          );
          const usable =
            r?.status === "observed" &&
            r.value !== null &&
            r.value.trim() !== "" &&
            Number.isFinite(Number(r.value)) &&
            Number(r.value) >= 0;
          result.push({
            section: scope,
            municipality_code: code,
            municipality: names[code] ?? code,
            period,
            measure,
            measure_label:
              scope === "employment"
                ? metric === "tyokay-tyollisyysaste"
                  ? "Employment rate, ages 18–64"
                  : "Unemployment rate, ages 18–64"
                : (scope === "rents"
                    ? "Average monthly rent per square metre"
                    : measure.startsWith("asvu_q1")
                      ? "Monthly rent, lower quartile"
                      : measure.startsWith("asvu_q3")
                        ? "Monthly rent, upper quartile"
                        : "Median monthly rent") +
                  ` (${room === "3" ? "3+" : room} rooms)`,
            value: usable ? r.value : null,
            unit:
              scope === "employment"
                ? "percent"
                : scope === "rents"
                  ? "EUR/m2/month"
                  : "EUR/month",
            status: usable
              ? "observed"
              : !s
                ? "not_imported"
                : !r
                  ? "not_published"
                  : r.status === "suppressed"
                    ? "suppressed"
                    : "unavailable",
            classification:
              scope === "employment"
                ? "2025 municipality boundaries"
                : "2026 municipality boundaries",
            source: statfin(
              scope === "employment"
                ? "115x"
                : scope === "rents"
                  ? "15fa"
                  : "15fc",
              scope === "employment" ? "tyokay" : "asvu",
            ),
            source_updated: s?.updated ?? "",
            snapshot: s?.versionId ?? "",
            data_mode: s?.mode ?? "unknown",
            note:
              scope === "employment"
                ? "Ages 18–64; year-end. Employment denominator: residents; unemployment denominator: labour force. Statistics Finland, CC BY 4.0."
                : "Non-subsidised flats. rooms-3 means three rooms or more. q1/q3 bound the middle 50%, not min/max. Limited municipality coverage; blank is not zero. Revised series from 2025. Statistics Finland, CC BY 4.0.",
          });
        }
  }
  // The latest employment cards also show change from the preceding year.
  const latest = snapshots
    .find((s) => s.scope === "employment")
    ?.periods.at(-1);
  if (latest)
    for (const code of codes) {
      const current = result.find(
        (r) =>
          r.section === "employment" &&
          r.municipality_code === code &&
          r.period === latest,
      );
      const previous = result.find(
        (r) =>
          r.section === "employment" &&
          r.municipality_code === code &&
          r.period === String(Number(latest) - 1),
      );
      if (current)
        result.push({
          ...current,
          measure: metric + ":annual_change",
          measure_label: (current.measure_label ?? metric) + " — annual change",
          value:
            current.value !== null && previous?.value != null
              ? String(
                  Math.round(
                    (Number(current.value) - Number(previous.value)) * 10,
                  ) / 10,
                )
              : null,
          unit: "percentage points vs previous year",
          status:
            current.value !== null && previous?.value != null
              ? "derived"
              : "unavailable",
        });
    }
  return result;
}
const columns: (keyof ExportRow)[] = [
  "section",
  "municipality_code",
  "municipality",
  "period",
  "measure",
  "measure_label",
  "value",
  "unit",
  "status",
  "classification",
  "source",
  "source_updated",
  "snapshot",
  "data_mode",
  "note",
];
/** Quote every field, preserve numeric precision and neutralize spreadsheet formulas in text. */
export function comparisonCsv(rows: ExportRow[]): string {
  if (rows.length > 2000) throw Error("EXPORT_LIMIT");
  const quote = (value: string) => '"' + value.replaceAll('"', '""') + '"';
  const text = (value: string) =>
    quote(/^[\s\uFEFF]*[=+@-]/.test(value) ? "'" + value : value);
  return (
    "\uFEFF" +
    [
      columns.map(text).join(","),
      ...rows.map((row) =>
        columns
          .map((key) => {
            const v = row[key] ?? "";
            return key === "value" && /^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(v)
              ? quote(v)
              : text(v);
          })
          .join(","),
      ),
    ].join("\r\n") +
    "\r\n"
  );
}
