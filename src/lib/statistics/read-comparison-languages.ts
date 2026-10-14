import { cachedStatistics } from "./public-cache";
import type { PrismaClient } from "@prisma/client";
import { area, object, strings, type SourceMode } from "./catalogue";
export async function readComparisonLanguageCatalogue(
  db: PrismaClient,
  mode: SourceMode,
) {
  const dataset = await db.statisticDataset.findUnique({
    where: {
      key:
        "languages-municipalities-2026" +
        (mode === "fixture" ? "-fixture" : ""),
    },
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
  const version = dataset?.currentVersion;
  if (!version || version.sourceMode !== mode) return null;
  const meta = object(version.metadata),
    source = object(meta.metadata);
  const variables = Array.isArray(source.variables)
    ? source.variables.map(object)
    : [];
  if (
    meta.table !== "11rm" ||
    meta.sex !== "SSS" ||
    !variables.some((v) => v.code === area)
  )
    throw Error("COMPARISON_LANGUAGE_CLASSIFICATION");
  const variable = variables.find((v) => v.code === "kieli_15_20180102");
  const codes = strings(variable?.values),
    labels = strings(variable?.valueTexts);
  if (codes.length !== labels.length)
    throw Error("COMPARISON_LANGUAGE_CATALOGUE");
  return {
    versionId: version.id,
    sourceUpdatedAt: version.sourceUpdatedAt.toISOString(),
    catalogue: codes
      .map((code, i) => ({ code, label: labels[i] }))
      .filter((l) => /^[a-z]{2,3}$/.test(l.code)),
  };
}
export async function readComparisonLanguageRows(
  db: PrismaClient,
  versionId: string,
  codes: string[],
  year: string,
  languages: string[],
) {
  if (
    codes.length < 2 ||
    codes.length > 4 ||
    codes.some((c) => !/^KU\d{3}$/.test(c)) ||
    !/^\d{4}$/.test(year) ||
    languages.length > 5 ||
    new Set(languages).size !== languages.length ||
    languages.some((l) => !/^[a-z]{2,3}$/.test(l))
  )
    throw Error("COMPARISON_LANGUAGE_SELECTION");
  if (!languages.length) return [];
  const budget = 2 * codes.length * (languages.length + 1);
  return cachedStatistics(
    [
      "comparison-languages",
      versionId,
      [...codes].sort(),
      year,
      [...languages].sort(),
      budget,
    ],
    async () => {
      const rows = await db.statisticObservation.findMany({
        where: {
          versionId,
          areaCode: { in: codes },
          period: { in: [year, String(Number(year) - 1)] },
          languageCode: { in: ["SSS", ...languages] },
          measureCode: "vaerak-vaesto",
          countryCode: "SSS",
          ageCode: "SSS",
        },
        select: {
          period: true,
          areaCode: true,
          languageCode: true,
          value: true,
          status: true,
        },
        take: budget + 1,
      });
      if (rows.length > budget) throw Error("COMPARISON_LANGUAGE_BUDGET");
      return rows.map((r) => ({ ...r, value: r.value?.toString() ?? null }));
    },
  );
}
