import "server-only";
import type { PrismaClient } from "@prisma/client";
import { datasetKey, type SourceMode } from "./catalogue";
import type { PopulationSnapshot } from "./dashboard";
export async function readMunicipalities(
  db: PrismaClient,
  mode: SourceMode,
): Promise<PopulationSnapshot | null> {
  const dataset = await db.statisticDataset.findUnique({
    where: { key: datasetKey(mode, "municipalities") },
    include: {
      currentVersion: {
        include: {
          observations: {
            orderBy: [{ areaCode: "asc" }, { period: "asc" }],
            take: 6181,
          },
        },
      },
    },
  });
  const v = dataset?.currentVersion;
  if (!v) return null;
  if (v.observations.length > 6180)
    throw Error("Snapshot exceeds reviewed limit");
  return {
    versionId: v.id,
    sourceMode: v.sourceMode,
    sourceUpdatedAt: v.sourceUpdatedAt.toISOString(),
    retrievedAt: v.retrievedAt.toISOString(),
    lastCheckedAt: dataset.lastCheckedAt?.toISOString() ?? null,
    rows: v.observations.map((r) => ({
      areaCode: r.areaCode,
      period: r.period,
      value: r.value?.toString() ?? null,
    })),
  };
}
