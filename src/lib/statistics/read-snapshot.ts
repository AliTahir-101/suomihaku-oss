import { cachedStatistics } from "./public-cache";
import type { PrismaClient } from "@prisma/client";

/** Read only published data, with a root SQL limit and a sentinel for overflow.
 * Never replace this with nested observations.take: multi-parent includes may
 * apply that limit in memory after transferring the complete child relation. */
export async function readPublishedSnapshot(
  db: PrismaClient,
  key: string,
  maxRows: number,
  areaCode?: string,
  languageCodes?: string[],
) {
  if (!Number.isInteger(maxRows) || maxRows < 1 || maxRows > 105060)
    throw Error("Invalid snapshot read budget");
  const dataset = await db.statisticDataset.findUnique({
    where: { key },
    select: {
      key: true,
      currentVersionId: true,
      lastCheckedAt: true,
      currentVersion: {
        select: {
          id: true,
          sourceMode: true,
          sourceUpdatedAt: true,
          retrievedAt: true,
        },
      },
    },
  });
  const version = dataset?.currentVersion;
  if (!dataset || !version) return null;
  const observations = await cachedStatistics(
    [
      key,
      version.id,
      maxRows,
      areaCode ?? "",
      languageCodes ? [...languageCodes].sort() : null,
    ],
    async () => {
      const rows = await db.statisticObservation.findMany({
        where: {
          versionId: version.id,
          ...(areaCode ? { areaCode } : {}),
          ...(languageCodes ? { languageCode: { in: languageCodes } } : {}),
        },
        orderBy: [
          { areaCode: "asc" },
          { measureCode: "asc" },
          { period: "asc" },
          { languageCode: "asc" },
        ],
        take: maxRows + 1,
        select: {
          areaCode: true,
          period: true,
          measureCode: true,
          languageCode: true,
          value: true,
          status: true,
        },
      });
      if (rows.length > maxRows) throw Error("Snapshot exceeds reviewed limit");
      return rows.map((r) => ({ ...r, value: r.value?.toString() ?? null }));
    },
  );
  return { ...dataset, currentVersion: { ...version, observations } };
}
