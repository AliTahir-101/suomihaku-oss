import { readPublishedSnapshot } from "./read-snapshot";
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { datasetKey, type SourceMode } from "./catalogue";
import type { PopulationSnapshot } from "./dashboard";
export async function readMunicipalities(
  db: PrismaClient,
  mode: SourceMode,
): Promise<PopulationSnapshot | null> {
  const dataset = await readPublishedSnapshot(
    db,
    datasetKey(mode, "municipalities"),
    6180,
  );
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
