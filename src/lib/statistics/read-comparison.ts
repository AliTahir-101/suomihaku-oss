import { cachedStatistics } from "./public-cache";
import type { PrismaClient } from "@prisma/client";
import { datasetKey, area, measure, type SourceMode } from "./catalogue";
import { measureCodes, isAgeMeasure } from "./indicators";
import {
  compatibleClassification,
  type ComparisonKind,
  type ComparisonSnapshot,
} from "./comparison";

// Only the selected municipalities are read; no national map payload or language cube.
export async function readComparison(
  db: PrismaClient,
  mode: SourceMode,
  codes: string[],
): Promise<ComparisonSnapshot[]> {
  if (
    codes.length < 1 ||
    codes.length > 4 ||
    new Set(codes).size !== codes.length ||
    codes.some((c) => !/^KU\d{3}$/.test(c))
  )
    throw Error("COMPARISON_AREAS");
  return Promise.all(
    (["municipalities", "age", "language"] as const).map(
      async (kind: ComparisonKind) => {
        const dataset = await db.statisticDataset.findUnique({
          where: { key: datasetKey(mode, kind) },
          select: {
            currentVersion: {
              select: {
                id: true,
                sourceMode: true,
                metadata: true,
                sourceUpdatedAt: true,
                retrievedAt: true,
              },
            },
          },
        });
        const v = dataset?.currentVersion;
        if (!v || v.sourceMode !== mode) throw Error("COMPARISON_UNAVAILABLE");
        const meta = v.metadata as Record<string, unknown>;
        if (!compatibleClassification(meta.classification))
          throw Error("COMPARISON_CLASSIFICATION");
        const dimensions = meta.dimensions as
          | Record<
              string,
              {
                category?: {
                  unit?: Record<string, { base?: string; decimals?: number }>;
                };
              }
            >
          | undefined;
        const measures = measureCodes(kind);
        for (const code of measures) {
          const unit = dimensions?.[measure]?.category?.unit?.[code];
          if (
            unit?.base !== (isAgeMeasure(code) ? "per cent" : "number") ||
            unit?.decimals !== (isAgeMeasure(code) ? 1 : 0)
          )
            throw Error("COMPARISON_UNITS");
        }
        const budget = codes.length * 20 * measures.length;
        const rows = await cachedStatistics(
          ["comparison", mode, kind, v.id, [...codes].sort(), measures, budget],
          async () => {
            const rows = await db.statisticObservation.findMany({
              where: {
                versionId: v.id,
                areaCode: { in: codes },
                measureCode: { in: measures },
                languageCode: "SSS",
                countryCode: "SSS",
                ageCode: "SSS",
              },
              select: {
                areaCode: true,
                period: true,
                measureCode: true,
                value: true,
                status: true,
              },
              orderBy: [
                { areaCode: "asc" },
                { period: "asc" },
                { measureCode: "asc" },
              ],
              take: budget + 1,
            });
            if (rows.length > budget) throw Error("COMPARISON_BUDGET");
            return rows.map((r) => ({
              ...r,
              value: r.value?.toString() ?? null,
            }));
          },
        );
        return {
          kind,
          versionId: v.id,
          sourceMode: mode,
          classification: area,
          sourceUpdatedAt: v.sourceUpdatedAt.toISOString(),
          retrievedAt: v.retrievedAt.toISOString(),
          rows,
        };
      },
    ),
  );
}
