import { readServiceConnections } from "../ptv/read-connections";
import { channelView } from "../ptv/contacts";
import { readPublishedSnapshot } from "./read-snapshot";
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { datasetKey, sourceUrl, type SourceMode } from "./catalogue";
import { ageIndicators, languageIndicators, measureCodes } from "./indicators";
import { coverageFor } from "../ptv/coverage";
import {
  nationalKey,
  localized,
  optionalObject,
  text,
} from "../ptv/national-contract";
import { publicServiceUrl } from "../ptv/contract";
import type { ConnectedData, ConnectedMetric } from "./connected";
export async function readConnected(
  db: PrismaClient,
  mode: SourceMode,
  area: string,
  name: string,
  locale: string,
  query = "",
  page = 1,
  relatedId = "",
): Promise<ConnectedData> {
  query = query.trim().slice(0, 100);
  if (!Number.isInteger(page) || page < 1 || page > 5000)
    throw Error("Invalid service page");
  const [datasets, catalogue] = await Promise.all([
    Promise.all(
      (["municipalities", "age", "language"] as const).map((scope) =>
        readPublishedSnapshot(db, datasetKey(mode, scope), 200, area),
      ),
    ).then((rows) => rows.filter((row) => row !== null)),
    db.ptvCatalogue.findUnique({
      where: { key: nationalKey(mode) },
      include: { currentBuild: true },
    }),
  ]);
  const metrics: ConnectedMetric[] = [];
  for (const group of ["population", "age", "language"] as const) {
    const v = datasets.find(
      (d) =>
        d.key ===
        datasetKey(mode, group === "population" ? "municipalities" : group),
    )?.currentVersion;
    if (!v) continue;
    if (v.observations.length > 200)
      throw Error("Connected snapshot exceeds bound");
    const years = [...new Set(v.observations.map((r) => r.period))]
      .sort()
      .slice(-6);
    const indicators =
      group === "population"
        ? [{ code: "vaerak-vaesto", label: "Residents" }]
        : group === "age"
          ? ageIndicators
          : languageIndicators;
    for (const indicator of indicators)
      metrics.push({
        id: group + ":" + indicator.code,
        label: indicator.label,
        group,
        unit: group === "population" ? "residents" : "% of residents",
        source: sourceUrl,
        updated: v.sourceUpdatedAt.toISOString(),
        values: years.map((year) => {
          const raw = v.observations.find(
            (r) => r.period === year && r.measureCode === indicator.code,
          )?.value;
          const total = v.observations.find(
            (r) => r.period === year && r.measureCode === "vaerak-vaesto",
          )?.value;
          return {
            year,
            value:
              raw == null
                ? null
                : group === "language"
                  ? total != null && Number(total) > 0
                    ? (100 * Number(raw)) / Number(total)
                    : null
                  : Number(raw),
          };
        }),
      });
  }
  const result: ConnectedData = {
    area,
    name,
    mode,
    metrics,
    services: [],
    serviceCount: null,
    serviceQuery: query,
    servicePage: page,
    serviceUpdated: catalogue?.currentBuild?.publishedAt?.toISOString() ?? null,
  };
  const population = datasets.find(
    (d) => d.key === datasetKey(mode, "municipalities"),
  )?.currentVersion;
  result.publishedAreas = population
    ? (
        await db.statisticObservation.groupBy({
          by: ["areaCode"],
          where: { versionId: population.id },
        })
      ).map((r) => r.areaCode)
    : [];
  result.comparisons = {};
  await Promise.all(
    (["population", "age", "language"] as const).map(async (group) => {
      const scope = group === "population" ? "municipalities" : group;
      const version = datasets.find(
        (d) => d.key === datasetKey(mode, scope),
      )?.currentVersion;
      const groupMetrics = metrics.filter((m) => m.group === group);
      const periods = [
        ...new Set(groupMetrics.flatMap((m) => m.values.map((v) => v.year))),
      ].slice(-6);
      if (!version || !periods.length) return;
      const codes = measureCodes(scope);
      const limit = 308 * periods.length * codes.length;
      const rows = await db.statisticObservation.findMany({
        where: {
          versionId: version.id,
          areaCode: { startsWith: "KU" },
          period: { in: periods },
          measureCode: { in: codes },
        },
        select: {
          areaCode: true,
          period: true,
          measureCode: true,
          value: true,
        },
        orderBy: [
          { areaCode: "asc" },
          { period: "asc" },
          { measureCode: "asc" },
        ],
        take: limit + 1,
      });
      if (rows.length > limit)
        throw Error("Connected comparison exceeds reviewed row budget");
      const totals = new Map(
        rows
          .filter((r) => r.measureCode === "vaerak-vaesto")
          .map((r) => [
            r.areaCode + ":" + r.period,
            r.value === null ? null : Number(r.value),
          ]),
      );
      for (const metric of groupMetrics) {
        const series: Record<string, Record<string, number | null>> = {};
        for (const period of periods) series[period] = {};
        for (const row of rows.filter(
          (r) => r.measureCode === metric.id.split(":")[1],
        )) {
          const total = totals.get(row.areaCode + ":" + row.period);
          series[row.period][row.areaCode] =
            row.value === null
              ? null
              : group === "language"
                ? total != null && total > 0
                  ? (100 * Number(row.value)) / total
                  : null
                : Number(row.value);
        }
        result.comparisons![metric.id] = series;
      }
    }),
  );
  if (!catalogue?.currentBuild) return result;
  const buildId = catalogue.currentBuild.id;
  result.buildId = buildId;
  let relatedOrganization: string | null = null;
  if (relatedId) {
    if (!/^[a-f0-9-]{36}$/i.test(relatedId))
      throw Error("Invalid related service");
    const original = await db.ptvEntity.findFirst({
      where: {
        buildId,
        entity: "service",
        contentId: relatedId,
        ...coverageFor(area.replace(/^KU/, ""), "", ""),
      },
      select: { contentId: true, name: true, organizationId: true },
    });
    if (!original?.organizationId) throw Error("Related service unavailable");
    relatedOrganization = original.organizationId;
    const publisher = await db.ptvEntity.findUnique({
      where: {
        buildId_entity_contentId: {
          buildId,
          entity: "organization",
          contentId: relatedOrganization,
        },
      },
      select: { name: true },
    });
    result.relatedTo = {
      id: original.contentId,
      name: original.name,
      organization: publisher?.name ?? "the same organisation",
    };
  }
  const where = {
    buildId,
    entity: "service",
    ...(relatedOrganization
      ? { organizationId: relatedOrganization, contentId: { not: relatedId } }
      : {}),
    ...coverageFor(area.replace(/^KU/, ""), "", ""),
    ...(query
      ? { searchText: { contains: query, mode: "insensitive" as const } }
      : {}),
  };
  const [count, services] = await Promise.all([
    db.ptvEntity.count({ where }),
    db.ptvEntity.findMany({
      where,
      orderBy: [{ name: "asc" }, { contentId: "asc" }],
      take: 10,
      skip: (page - 1) * 10,
    }),
  ]);
  result.serviceCount = count;
  const expansion = await readServiceConnections(
    db,
    buildId,
    services.map((s) => s.contentId),
  );
  const channelIds = [
    ...new Set(
      expansion.connections.flatMap((c) => (c.channelId ? [c.channelId] : [])),
    ),
  ];
  const organizationIds = [
    ...new Set(
      services.flatMap((s) => (s.organizationId ? [s.organizationId] : [])),
    ),
  ];
  const [channels, organizations] = await Promise.all([
    db.ptvEntity.findMany({
      where: {
        buildId,
        entity: "service-channel",
        contentId: { in: channelIds },
      },
      take: 50,
    }),
    db.ptvEntity.findMany({
      where: {
        buildId,
        entity: "organization",
        contentId: { in: organizationIds },
      },
      take: 10,
    }),
  ]);
  result.services = services.map((s) => {
    const translated = localized(
      optionalObject(s.payload).languageVersions,
      locale,
    );
    const organization = organizations.find(
      (o) => o.contentId === s.organizationId,
    );
    return {
      id: "service:" + s.contentId,
      name: text(translated.value.name) || s.name,
      language: translated.language,
      url: publicServiceUrl(s.contentId),
      summary: text(translated.value.summary),
      instructions: text(translated.value.userInstructions),
      conditions: text(translated.value.conditions),
      organizationId: organization?.contentId ?? null,
      organization: organization
        ? text(
            localized(
              optionalObject(organization.payload).languageVersions,
              locale,
            ).value.name,
          ) || organization.name
        : null,
      channelsTruncated: expansion.truncated,
      channels: expansion.connections
        .filter((c) => c.serviceId === s.contentId)
        .flatMap((connection) => {
          const channel = channels.find(
            (c) => c.contentId === connection.channelId,
          );
          if (!channel) return [];
          const contact = channelView(
            channel.payload,
            connection.payload,
            locale,
          );
          return [
            {
              id: channel.contentId,
              name: contact.name || channel.name,
              type: contact.type,
              contact,
            },
          ];
        }),
    };
  });
  return result;
}
