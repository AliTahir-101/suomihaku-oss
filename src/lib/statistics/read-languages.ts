import "server-only";
import type { PrismaClient } from "@prisma/client";
import type { SourceMode } from "./catalogue";
import type { LanguageSnapshot } from "./languages";
export async function readLanguages(
  db: PrismaClient,
  mode: SourceMode,
): Promise<LanguageSnapshot | null> {
  const dataset = await db.statisticDataset.findUnique({
    where: {
      key:
        "languages-municipalities-2026" +
        (mode === "fixture" ? "-fixture" : ""),
    },
    include: {
      currentVersion: {
        include: {
          observations: { take: 105061, orderBy: [{ period: "asc" }] },
        },
      },
    },
  });
  const version = dataset?.currentVersion;
  if (!version) return null;
  if (version.observations.length > 105060) throw Error("Snapshot too large");
  const years = [...new Set(version.observations.map((r) => r.period))].sort(),
    cells: LanguageSnapshot["cells"] = {};
  for (const row of version.observations) {
    const area = cells[row.areaCode] ?? (cells[row.areaCode] = {});
    const group =
      area[row.languageCode] ??
      (area[row.languageCode] = years.map(() => [null, "missing"]));
    group[years.indexOf(row.period)] = [
      row.value?.toString() ?? null,
      row.status,
    ];
  }
  return {
    versionId: version.id,
    sourceMode: version.sourceMode,
    sourceUpdatedAt: version.sourceUpdatedAt.toISOString(),
    retrievedAt: version.retrievedAt.toISOString(),
    lastCheckedAt: dataset.lastCheckedAt?.toISOString() ?? null,
    years,
    cells,
  };
}
