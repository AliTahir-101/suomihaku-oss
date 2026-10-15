import type { PrismaClient } from "@prisma/client";
import { cachedStatistics } from "./public-cache";
import { economyKey, economyScopes } from "./economy";
import type { SourceMode } from "./catalogue";
export async function readEconomy(
  db: PrismaClient,
  mode: SourceMode,
  codes: string[],
) {
  if (
    codes.length < 1 ||
    codes.length > 4 ||
    new Set(codes).size !== codes.length ||
    codes.some((c) => !/^KU\d{3}$/.test(c))
  )
    throw Error("COMPARISON_AREAS");
  const budget = codes.length * 40 * 12;
  return Promise.all(
    economyScopes.map(async (scope) => {
      const dataset = await db.statisticDataset.findUnique({
        where: { key: economyKey(scope, mode) },
        select: {
          currentVersion: {
            select: {
              id: true,
              metadata: true,
              sourceMode: true,
              sourceUpdatedAt: true,
            },
          },
        },
      });
      const v = dataset?.currentVersion;
      if (!v || v.sourceMode !== mode) return null;
      const meta = v.metadata as {
        scope?: string;
        classification?: string;
        periods?: string[];
        definitionVersion?: number;
      };
      if (
        meta.scope !== scope ||
        meta.definitionVersion !== 1 ||
        meta.classification !==
          (scope === "employment" ? "alue_23_20250101" : "alue_44_20260101") ||
        !Array.isArray(meta.periods) ||
        meta.periods.length > 40
      )
        throw Error("COMPARISON_CLASSIFICATION");
      const rows = await cachedStatistics(
        ["economy-v1", scope, mode, v.id, [...codes].sort()],
        async () => {
          const rows = await db.statisticObservation.findMany({
            where: { versionId: v.id, areaCode: { in: codes } },
            select: {
              areaCode: true,
              measureCode: true,
              period: true,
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
        scope,
        mode,
        versionId: v.id,
        periods: meta.periods,
        updated: v.sourceUpdatedAt.toISOString(),
        rows,
      };
    }),
  );
}
export type EconomySnapshot = NonNullable<
  Awaited<ReturnType<typeof readEconomy>>[number]
>;
