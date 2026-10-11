import "server-only";
import type { PrismaClient } from "@prisma/client";
import { datasetKey, sourceUrl, type SourceMode } from "./catalogue";
import { ageIndicators, languageIndicators } from "./indicators";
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
): Promise<ConnectedData> {
  const [datasets, catalogue] = await Promise.all([
    db.statisticDataset.findMany({
      where: {
        key: {
          in: (["municipalities", "age", "language"] as const).map((s) =>
            datasetKey(mode, s),
          ),
        },
      },
      include: {
        currentVersion: {
          include: {
            observations: {
              where: { areaCode: area },
              orderBy: { period: "asc" },
              take: 201,
            },
          },
        },
      },
    }),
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
  if (!catalogue?.currentBuild) return result;
  const buildId = catalogue.currentBuild.id;
  const where = {
    buildId,
    entity: "service",
    ...coverageFor(area.replace(/^KU/, ""), "", ""),
  };
  const [count, services] = await Promise.all([
    db.ptvEntity.count({ where }),
    db.ptvEntity.findMany({
      where,
      orderBy: [{ name: "asc" }, { contentId: "asc" }],
      take: 5,
    }),
  ]);
  result.serviceCount = count;
  result.services = await Promise.all(
    services.map(async (s) => {
      const [connections, organization] = await Promise.all([
        db.ptvEntity.findMany({
          where: { buildId, entity: "connection", serviceId: s.contentId },
          orderBy: { contentId: "asc" },
          take: 2,
        }),
        s.organizationId
          ? db.ptvEntity.findUnique({
              where: {
                buildId_entity_contentId: {
                  buildId,
                  entity: "organization",
                  contentId: s.organizationId,
                },
              },
            })
          : null,
      ]);
      const channels = await db.ptvEntity.findMany({
        where: {
          buildId,
          entity: "service-channel",
          contentId: {
            in: connections.flatMap((c) => (c.channelId ? [c.channelId] : [])),
          },
        },
        orderBy: { contentId: "asc" },
        take: 2,
      });
      const translated = localized(
        optionalObject(s.payload).languageVersions,
        locale,
      );
      return {
        id: "service:" + s.contentId,
        name: text(translated.value.name) || s.name,
        language: translated.language,
        url: publicServiceUrl(s.contentId),
        organizationId: organization?.contentId ?? null,
        organization: organization
          ? text(
              localized(
                optionalObject(organization.payload).languageVersions,
                locale,
              ).value.name,
            ) || organization.name
          : null,
        channels: channels.map((c) => ({
          id: c.contentId,
          name:
            text(
              localized(optionalObject(c.payload).languageVersions, locale)
                .value.name,
            ) || c.name,
          type: text(optionalObject(c.payload).serviceChannelType),
        })),
      };
    }),
  );
  return result;
}
