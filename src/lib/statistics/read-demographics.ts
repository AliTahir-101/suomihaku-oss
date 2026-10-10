import "server-only";
import type { PrismaClient } from "@prisma/client";
import { datasetKey, type SourceMode } from "./catalogue";
import { measureCodes, type DemographicKind } from "./indicators";
import type { DemographicSnapshot } from "./demographics";
export async function readDemographics(
  db: PrismaClient,
  mode: SourceMode,
  kind: DemographicKind,
): Promise<DemographicSnapshot | null> {
  const max = 309 * 20 * measureCodes(kind).length;
  const dataset = await db.statisticDataset.findUnique({
    where: { key: datasetKey(mode, kind) },
    include: {
      currentVersion: {
        include: {
          observations: {
            orderBy: [
              { areaCode: "asc" },
              { measureCode: "asc" },
              { period: "asc" },
            ],
            take: max + 1,
          },
        },
      },
    },
  });
  const v = dataset?.currentVersion;
  if (!v) return null;
  if (v.observations.length > max)
    throw Error("Snapshot exceeds reviewed limit");
  const years = [...new Set(v.observations.map((r) => r.period))].sort();
  const areas: DemographicSnapshot["areas"] = {};
  for (const row of v.observations) {
    const members = areas[row.areaCode] ?? (areas[row.areaCode] = {});
    const values =
      members[row.measureCode] ??
      (members[row.measureCode] = Array<string | null>(years.length).fill(
        null,
      ));
    values[years.indexOf(row.period)] = row.value?.toString() ?? null;
  }
  return {
    kind,
    versionId: v.id,
    sourceMode: v.sourceMode,
    sourceUpdatedAt: v.sourceUpdatedAt.toISOString(),
    retrievedAt: v.retrievedAt.toISOString(),
    lastCheckedAt: dataset.lastCheckedAt?.toISOString() ?? null,
    years,
    areas,
  };
}
