import { readAdminStatistics } from "../src/lib/statistics/admin-summary";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { loadLocalDatabase } from "./local-env";
import { entities, nationalKey } from "../src/lib/ptv/national-contract";
import { readNationalDirectory } from "../src/components/national-directory";
const target = loadLocalDatabase();
const mode = process.argv.includes("--live") ? "live" : "fixture";
if (process.argv.slice(2).some((a) => a !== "--live"))
  throw Error("Use --live or no arguments");
const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: target.connectionString,
    max: 2,
    statement_timeout: 3000,
  }),
});
try {
  const catalogue = await db.ptvCatalogue.findUnique({
    where: { key: nationalKey(mode) },
    include: { currentBuild: true },
  });
  assert.ok(catalogue?.currentBuild, "No published national snapshot");
  const build = catalogue.currentBuild;
  assert.equal(build.status, "published");
  assert.equal(build.captureVersion, 3, "Requires reconciled capture protocol");
  assert.equal(build.entityIndex, entities.length);
  assert.equal((build.syncState as { phase?: string }).phase, "verify");
  assert.equal((build.syncState as { index?: number }).index, entities.length);
  const counts = await db.ptvEntity.groupBy({
    by: ["entity"],
    where: { buildId: build.id },
    _count: true,
  });
  for (const entity of entities) {
    const count = counts.find((c) => c.entity === entity)?._count;
    assert.ok(count && count > 0, entity);
    assert.equal(
      count,
      (build.resourceTotals as Record<string, number>)[entity],
      entity + " exact source total",
    );
  }
  const missing = await db.$queryRaw<
    Array<{ relationship: string; missing: bigint }>
  >`
    SELECT 'connection-service' AS relationship, COUNT(*) AS missing FROM "PtvEntity" c
    LEFT JOIN "PtvEntity" s ON s."buildId"=c."buildId" AND s.entity='service' AND s."contentId"=c."serviceId"
    WHERE c."buildId"=${build.id} AND c.entity='connection' AND s."contentId" IS NULL
    UNION ALL
    SELECT 'connection-channel', COUNT(*) FROM "PtvEntity" c
    LEFT JOIN "PtvEntity" s ON s."buildId"=c."buildId" AND s.entity='service-channel' AND s."contentId"=c."channelId"
    WHERE c."buildId"=${build.id} AND c.entity='connection' AND s."contentId" IS NULL
    UNION ALL
    SELECT 'publisher-organisation', COUNT(*) FROM "PtvEntity" c
    LEFT JOIN "PtvEntity" s ON s."buildId"=c."buildId" AND s.entity='organization' AND s."contentId"=c."organizationId"
    WHERE c."buildId"=${build.id} AND c.entity IN ('service','service-channel') AND s."contentId" IS NULL`;
  const missingTitles = await db.ptvEntity.groupBy({
    by: ["entity"],
    where: { buildId: build.id, name: "Source title unavailable" },
    _count: true,
  });
  const samples = [];
  for (const [label, municipality, q] of [
    ["Finland", "", ""],
    ["Helsinki", "091", ""],
    ["Tampere", "837", ""],
    ["Oulu", "564", ""],
    ["Rovaniemi", "698", ""],
    ["Mariehamn", "478", ""],
    ["Library search", "", "kirjasto"],
  ]) {
    const start = performance.now();
    const result = await readNationalDirectory(
      db,
      mode,
      q,
      1,
      municipality,
      "",
      "",
    );
    assert.ok(result);
    assert.ok(result.services.length <= 20);
    for (const connection of result.connections)
      assert.ok(
        result.services.some((s) => s.contentId === connection.serviceId),
      );
    assert.ok(result.connections.length <= 100);
    assert.ok(result.channels.length <= 100);
    assert.ok(result.organizations.length <= 20);
    for (const service of result.services)
      assert.ok(
        result.connections.filter((c) => c.serviceId === service.contentId)
          .length <= 5,
      );
    const responseBytes = Buffer.byteLength(JSON.stringify(result));
    assert.ok(
      responseBytes <= 5 * 1024 * 1024,
      "Directory read exceeds 5 MiB review budget",
    );
    samples.push({
      label,
      matches: result.count,
      returned: result.services.length,
      responseBytes,
      channels: result.channels.length,
      organisations: result.organizations.length,
      milliseconds: Math.round(performance.now() - start),
    });
  }
  const adminStart = performance.now();
  const adminPreview = await readAdminStatistics(db);
  const adminBytes = Buffer.byteLength(JSON.stringify(adminPreview));
  assert.ok(
    adminBytes <= 256 * 1024,
    "Admin preview exceeds 256 KiB review budget",
  );
  const adminSummary = {
    rows: adminPreview.reduce(
      (sum, d) => sum + (d.currentVersion?.observations.length ?? 0),
      0,
    ),
    bytes: adminBytes,
    milliseconds: Math.round(performance.now() - adminStart),
  };
  assert.ok(adminSummary.rows <= 240);
  const storage =
    await db.$queryRaw`SELECT pg_size_pretty(pg_database_size(current_database())) AS database, pg_size_pretty(pg_total_relation_size('"PtvEntity"')) AS ptv, pg_size_pretty(pg_total_relation_size('"StatisticObservation"')) AS statistics`;
  console.log(
    JSON.stringify(
      {
        mode,
        buildId: build.id,
        startedAt: build.startedAt,
        publishedAt: build.publishedAt,
        counts,
        resourceTotals: build.resourceTotals,
        captureVersion: build.captureVersion,
        syncState: build.syncState,
        missing,
        missingTitles,
        samples,
        adminSummary,
        storage,
      },
      (_, value) => (typeof value === "bigint" ? Number(value) : value),
      2,
    ),
  );
} finally {
  await db.$disconnect();
}
