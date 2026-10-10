import "server-only";
import type { PrismaClient } from "@prisma/client";
import {
  originYears,
  originKey,
  rankedCountries,
  type OriginScope,
} from "./origins";
export async function readOrigins(
  db: PrismaClient,
  mode: string,
  scope: OriginScope,
  year: string,
  areaCode: string,
  ageCode: string,
  foreignOnly: boolean,
  selectedCountry?: string,
) {
  const datasets = await db.statisticDataset.findMany({
    where: { key: { in: originYears.map((y) => originKey(scope, y, mode)) } },
    include: { currentVersion: true },
  });
  const dataset = datasets.find((d) => d.key === originKey(scope, year, mode)),
    version = dataset?.currentVersion;
  if (!version) return null;
  const rows = await db.statisticObservation.findMany({
    where: { versionId: version.id, areaCode, ageCode },
    take: 220,
  });
  const allowed = new Map(
    rankedCountries(scope)
      .filter((c) => !foreignOnly || c.code !== "246")
      .map((c) => [c.code, c.label]),
  );
  const countries = rows
    .filter((r) => allowed.has(r.countryCode))
    .map((r) => ({
      code: r.countryCode,
      label: allowed.get(r.countryCode)!,
      value:
        r.status === "observed" && r.value !== null ? Number(r.value) : null,
      status: r.status,
    }))
    .sort(
      (a, b) =>
        (b.value ?? -1) - (a.value ?? -1) || a.code.localeCompare(b.code),
    );
  const top = countries.filter((c) => c.value !== null).slice(0, 10),
    chosen = countries.find((c) => c.code === selectedCountry) ?? top[0];
  const trends = chosen
    ? await Promise.all(
        originYears.map(async (period) => {
          const v = datasets.find(
            (d) => d.key === originKey(scope, period, mode),
          )?.currentVersion;
          const row = v
            ? await db.statisticObservation.findFirst({
                where: {
                  versionId: v.id,
                  areaCode,
                  ageCode,
                  countryCode: chosen.code,
                },
              })
            : null;
          return {
            period,
            value:
              row?.status === "observed" && row.value !== null
                ? Number(row.value)
                : null,
            sourceUpdatedAt: v?.sourceUpdatedAt.toISOString() ?? null,
          };
        }),
      )
    : [];
  const ageRows =
    chosen && scope !== "birth-municipalities"
      ? await db.statisticObservation.findMany({
          where: { versionId: version.id, areaCode, countryCode: chosen.code },
          take: 20,
        })
      : [];
  return {
    top,
    countries,
    chosen,
    trends,
    ageRows: ageRows.map((r) => ({
      code: r.ageCode,
      value:
        r.status === "observed" && r.value !== null ? Number(r.value) : null,
    })),
    total: rows.find((r) => r.countryCode === "SSS")?.value?.toString() ?? null,
    unknown: rows.find((r) => r.countryCode === "X")?.value?.toString() ?? null,
    missing: countries.filter((c) => c.value === null).length,
    sourceUpdatedAt: version.sourceUpdatedAt.toISOString(),
    retrievedAt: version.retrievedAt.toISOString(),
    versionId: version.id,
  };
}
