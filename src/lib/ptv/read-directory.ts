import { discoveryWhere } from "./discovery";
import {
  directoryBypass,
  reportDirectoryMeasurement,
} from "./cache-measurement";
import { cachedDirectory, publicDirectoryCache } from "./public-cache";
import type { PrismaClient } from "@prisma/client";
import { readServiceConnections } from "./read-connections";
import { coverageFor } from "./coverage";
import { nationalKey, uuid } from "./national-contract";
export async function readNationalDirectory(
  db: PrismaClient,
  mode: "fixture" | "live",
  q: string,
  page: number,
  municipality: string,
  region: string,
  county: string,
  relatedId = "",
  category = "",
  serviceLanguage = "",
) {
  const filters = discoveryWhere(category, serviceLanguage);
  if (relatedId) relatedId = uuid(relatedId);
  const catalogue = await db.ptvCatalogue.findUnique({
    where: { key: nationalKey(mode) },
    include: { currentBuild: true },
  });
  if (!catalogue?.currentBuild) return null;
  const buildId = catalogue.currentBuild.id;
  // Publication pointer is always read fresh. A new build cannot reuse old data.
  // Related keys retain the excluded service: organisation-wide reuse would change
  // pagination/counts. Unknown services throw before any value is stored.
  const bypass = directoryBypass(Boolean(q), page);
  const cache = bypass === "none" ? await publicDirectoryCache() : undefined;
  const data = await cachedDirectory(
    cache,
    [
      mode,
      buildId,
      q,
      page,
      municipality,
      region,
      county,
      relatedId,
      category,
      serviceLanguage,
    ],
    async () => {
      const coverage = coverageFor(municipality, region, county);
      let relatedTo:
        { id: string; name: string; organization: string } | undefined;
      let publisherId: string | undefined;
      if (relatedId) {
        const source = await db.ptvEntity.findFirst({
          where: {
            buildId,
            entity: "service",
            contentId: relatedId,
            ...coverage,
          },
          select: { name: true, organizationId: true },
        });
        if (!source?.organizationId) throw Error("Related service unavailable");
        publisherId = source.organizationId;
        const org = await db.ptvEntity.findUnique({
          where: {
            buildId_entity_contentId: {
              buildId,
              entity: "organization",
              contentId: publisherId,
            },
          },
          select: { name: true },
        });
        relatedTo = {
          id: relatedId,
          name: source.name,
          organization: org?.name ?? "this organisation",
        };
      }
      const where = {
        AND: filters,
        buildId,
        entity: "service",
        ...(publisherId
          ? { organizationId: publisherId, contentId: { not: relatedId } }
          : {}),
        ...(q
          ? { searchText: { contains: q, mode: "insensitive" as const } }
          : {}),
        ...coverage,
      };
      const [count, services] = await Promise.all([
        db.ptvEntity.count({ where }),
        db.ptvEntity.findMany({
          where,
          orderBy: [{ name: "asc" }, { contentId: "asc" }],
          take: 20,
          skip: (page - 1) * 20,
        }),
      ]);
      const expansion = await readServiceConnections(
        db,
        buildId,
        services.map((s) => s.contentId),
      );
      const visible = expansion.connections;
      const ids = [
        ...new Set(
          visible.map((c) => c.channelId).filter((id): id is string => !!id),
        ),
      ];
      const [channels, organizations] = await Promise.all([
        db.ptvEntity.findMany({
          where: { buildId, entity: "service-channel", contentId: { in: ids } },
        }),
        db.ptvEntity.findMany({
          where: {
            buildId,
            entity: "organization",
            contentId: {
              in: services.map((s) => s.organizationId!).filter(Boolean),
            },
          },
        }),
      ]);
      return {
        count,
        services,
        connections: visible,
        channels,
        organizations,
        mode,
        truncated: expansion.truncated,
        relatedTo,
      };
    },
    Date.now(),
    {
      bypass,
      kind: relatedId ? "related" : "directory",
      report: reportDirectoryMeasurement,
    },
  );
  return { ...data, build: catalogue.currentBuild };
}
