import type { PrismaClient } from "@prisma/client";
import { cachedStatistics } from "./public-cache";
import {
  safetyScopes,
  safetyKey,
  safetyClassification,
  safetyMetrics,
  safetySource,
} from "./safety";
import type { ExportRow } from "./comparison-export";
export async function readSafety(
  db: PrismaClient,
  codes: string[],
  year: string,
  measures: string[],
) {
  if (
    codes.length < 2 ||
    codes.length > 4 ||
    new Set(codes).size !== codes.length ||
    codes.some((c) => !/^KU\d{3}$/.test(c)) ||
    !/^20\d{2}$/.test(year)
  )
    throw Error("COMPARISON_AREAS");
  return Promise.all(
    safetyScopes
      .filter((scope) =>
        safetyMetrics.some(
          (m) => m.scope === scope && measures.includes(m.code),
        ),
      )
      .map(async (scope) => {
        const dataset = await db.statisticDataset.findUnique({
          where: { key: safetyKey(scope) },
          select: {
            currentVersion: {
              select: {
                id: true,
                metadata: true,
                sourceUpdatedAt: true,
                sourceMode: true,
              },
            },
          },
        });
        const v = dataset?.currentVersion;
        if (!v || v.sourceMode !== "live") return null;
        const meta = v.metadata as {
          scope?: string;
          definitionVersion?: number;
          classification?: string;
          coverage?: string[];
        };
        if (
          meta.scope !== scope ||
          meta.definitionVersion !== 1 ||
          meta.classification !== safetyClassification(scope) ||
          !Array.isArray(meta.coverage)
        )
          throw Error("COMPARISON_CLASSIFICATION");
        const wanted = safetyMetrics
          .filter((m) => m.scope === scope && measures.includes(m.code))
          .flatMap((m) =>
            m.scope === "crime" ? [m.code, m.code + "-count"] : [m.code],
          );
        const rows = await cachedStatistics(
          ["safety-preview-v1", v.id, [...codes].sort(), year, wanted],
          async () => {
            const rows = await db.statisticObservation.findMany({
              where: {
                versionId: v.id,
                areaCode: { in: codes },
                period: year,
                measureCode: { in: wanted },
              },
              select: {
                areaCode: true,
                period: true,
                measureCode: true,
                value: true,
                status: true,
              },
              orderBy: [{ areaCode: "asc" }, { measureCode: "asc" }],
              take: 33,
            });
            if (rows.length > 32) throw Error("COMPARISON_BUDGET");
            return rows.map((r) => ({
              ...r,
              value: r.value?.toString() ?? null,
            }));
          },
        );
        return {
          scope,
          versionId: v.id,
          updated: v.sourceUpdatedAt.toISOString(),
          classification: meta.classification,
          coverage: meta.coverage,
          rows,
        };
      }),
  );
}
export type SafetyData = Awaited<ReturnType<typeof readSafety>> | null;
export function safetyCell(
  data: SafetyData,
  scope: string,
  code: string,
  metric: string,
) {
  const snapshot = data?.find((s) => s?.scope === scope);
  const row = snapshot?.rows.find(
    (r) => r.areaCode === code && r.measureCode === metric,
  );
  return {
    value: row?.value ?? null,
    status: row?.status ?? "missing",
    snapshot,
  };
}
export function safetyExport(
  data: SafetyData,
  codes: string[],
  names: Record<string, string>,
  year: string,
  measures: string[],
): ExportRow[] {
  return safetyMetrics
    .filter((m) => measures.includes(m.code))
    .flatMap((m) =>
      codes.flatMap((code) =>
        (m.scope === "crime" ? [m.code, m.code + "-count"] : [m.code]).map(
          (metric) => {
            const cell = safetyCell(data, m.scope, code, metric);
            return {
              section: "recorded_crime_and_road_accidents",
              municipality_code: code,
              municipality: names[code] ?? code,
              period: year,
              measure: metric,
              measure_label: m.label,
              value: cell.value,
              unit:
                m.scope === "crime" && !metric.endsWith("-count")
                  ? "per 1,000 residents"
                  : "number",
              status: cell.status,
              classification:
                cell.snapshot?.classification ?? safetyClassification(m.scope),
              source: safetySource(m.scope),
              source_updated: cell.snapshot?.updated ?? "",
              snapshot: cell.snapshot?.versionId ?? "",
              data_mode: "live",
              note: "Statistics Finland. Recorded incidents by place; not personal risk. Missing is not zero. Annual periods only; preliminary status retained. CC BY 4.0.",
            };
          },
        ),
      ),
    );
}
