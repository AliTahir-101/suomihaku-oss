import { economyScopes, economyKey } from "./economy";
import type { PrismaClient } from "@prisma/client";
import { datasetKey } from "./catalogue";

/** Root-level limits are intentional: Prisma can fetch all child rows before
 * applying a nested take across several parent versions in the application. */
export async function readAdminStatistics(db: PrismaClient) {
  const keys = (["fixture", "live"] as const).flatMap((mode) => [
    ...economyScopes.map((scope) => economyKey(scope, mode)),
    ...(
      ["national", "municipalities", "age", "language", "languages"] as const
    ).map((scope) => datasetKey(mode, scope)),
  ]);
  const datasets = await db.statisticDataset.findMany({
    where: { key: { in: keys } },
    orderBy: { key: "asc" },
    select: {
      key: true,
      currentVersionId: true,
      lastCheckedAt: true,
      currentVersion: {
        select: { id: true, sourceUpdatedAt: true, retrievedAt: true },
      },
    },
  });
  return Promise.all(
    datasets.map(async (dataset) => ({
      ...dataset,
      currentVersion: dataset.currentVersion
        ? {
            ...dataset.currentVersion,
            observations: await db.statisticObservation.findMany({
              where: {
                versionId: dataset.currentVersion.id,
                countryCode: "SSS",
                ageCode: "SSS",
              },
              orderBy: [
                { areaCode: "asc" },
                { period: "asc" },
                { coordinate: "asc" },
              ],
              take: 24,
              select: {
                coordinate: true,
                areaCode: true,
                period: true,
                measureCode: true,
                languageCode: true,
                value: true,
                status: true,
              },
            }),
          }
        : null,
    })),
  );
}
