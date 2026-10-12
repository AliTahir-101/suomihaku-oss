import { readPublishedSnapshot } from "./read-snapshot";
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { municipalityCodes, type SourceMode } from "./catalogue";
import { object, strings } from "./catalogue";
import { languageCodes, type LanguageSnapshot } from "./languages";
export async function readLanguages(
  db: PrismaClient,
  mode: SourceMode,
  area?: string,
  mapLanguage?: string,
): Promise<LanguageSnapshot | null> {
  if (mapLanguage && !/^[a-z]{2,3}$/.test(mapLanguage))
    throw Error("Invalid language");
  if (area && !municipalityCodes.includes(area))
    throw Error("Invalid municipality");
  const dataset = await readPublishedSnapshot(
    db,
    "languages-municipalities-2026" + (mode === "fixture" ? "-fixture" : ""),
    area ? 5000 : mapLanguage ? 12360 : 105060,
    area,
    area ? undefined : mapLanguage ? ["SSS", mapLanguage] : languageCodes,
  );
  const version = dataset?.currentVersion;
  if (!version) return null;
  if (version.observations.length > 105060) throw Error("Snapshot too large");
  const record = await db.statisticVersion.findUniqueOrThrow({
    where: { id: version.id },
    select: { metadata: true },
  });
  const semantic = object(record.metadata);
  const variables = object(semantic.metadata).variables;
  const variable = Array.isArray(variables)
    ? variables.map(object).find((v) => v.code === "kieli_15_20180102")
    : undefined;
  const codes = strings(variable?.values),
    labels = strings(variable?.valueTexts);
  if (codes.length !== labels.length) throw Error("Invalid language catalogue");
  const catalogue = codes
    .map((code, i) => ({ code, label: labels[i] }))
    .filter((l) => /^[a-z]{2,3}$/.test(l.code))
    .sort((a, b) => a.label.localeCompare(b.label, "en"));
  if (mapLanguage && !catalogue.some((l) => l.code === mapLanguage))
    return null;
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
    catalogue,
    completeClassification: semantic.completeClassification === true,
    sourceMode: version.sourceMode,
    sourceUpdatedAt: version.sourceUpdatedAt.toISOString(),
    retrievedAt: version.retrievedAt.toISOString(),
    lastCheckedAt: dataset.lastCheckedAt?.toISOString() ?? null,
    years,
    cells,
  };
}
