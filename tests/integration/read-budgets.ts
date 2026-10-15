import {
  readComparisonLanguageCatalogue,
  readComparisonLanguageRows,
} from "../../src/lib/statistics/read-comparison-languages";
import { readEconomy } from "../../src/lib/statistics/read-economy";
import { readComparison } from "../../src/lib/statistics/read-comparison";
import { readServiceConnections } from "../../src/lib/ptv/read-connections";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { readAdminStatistics } from "../../src/lib/statistics/admin-summary";
import { readPublishedSnapshot } from "../../src/lib/statistics/read-snapshot";
import { datasetKey } from "../../src/lib/statistics/catalogue";
export async function verifyReadBudgets(db: PrismaClient, queries: string[]) {
  const admin = await readAdminStatistics(db);
  assert.ok(admin.length > 1, "Exercise multiple published parent versions");
  assert.ok(
    admin.reduce(
      (sum, d) => sum + (d.currentVersion?.observations.length ?? 0),
      0,
    ) <= 384,
  );
  const language = await readPublishedSnapshot(
    db,
    datasetKey("fixture", "languages"),
    105060,
  );
  assert.ok(
    language && language.currentVersion.observations.length > 24,
    "Use a real large fixture, not only a tiny parent relation",
  );
  await assert.rejects(
    readPublishedSnapshot(db, datasetKey("fixture", "languages"), 24),
    /exceeds reviewed limit/,
  );
  const oneArea = await readPublishedSnapshot(
    db,
    datasetKey("fixture", "municipalities"),
    200,
    "KU091",
  );
  assert.ok(
    oneArea &&
      oneArea.currentVersion.observations.every((r) => r.areaCode === "KU091"),
  );
  const mapLanguages = await readPublishedSnapshot(
    db,
    datasetKey("fixture", "languages"),
    4000,
    undefined,
    ["fi", "SSS"],
  );
  assert.ok(
    mapLanguages?.currentVersion.observations.every((r) =>
      ["fi", "SSS"].includes(r.languageCode),
    ),
  );
  const detailLanguages = await readPublishedSnapshot(
    db,
    datasetKey("fixture", "languages"),
    5000,
    "KU091",
  );
  assert.ok(
    detailLanguages?.currentVersion.observations.every(
      (r) => r.areaCode === "KU091",
    ),
  );
  const reads = queries.filter((sql) =>
    sql.includes('FROM "public"."StatisticObservation"'),
  );
  assert.ok(reads.length >= 4);
  assert.ok(
    reads.every((sql) => /\bLIMIT\s+\$\d+/i.test(sql)),
    "Every observation read must enforce its bound in SQL, not after transfer",
  );
  assert.ok(reads.every((sql) => !sql.includes('"metadata"')));
  // Six additional bounded summary reads: three economy datasets in two source modes.
  assert.ok(reads.length <= 19, "Bound the number of summary/version queries");
  const singleStart = queries.length;
  const single = await readComparison(db, "fixture", ["KU091"]);
  assert.equal(single.length, 3);
  assert.ok(single.every((s) => s.rows.every((r) => r.areaCode === "KU091")));
  const singleReads = queries
    .slice(singleStart)
    .filter((sql) => sql.includes('"StatisticObservation"'));
  assert.equal(singleReads.length, 3);
  assert.ok(singleReads.every((sql) => /\bLIMIT\s+\$\d+/i.test(sql)));
  const economyStart = queries.length;
  const economy = await readEconomy(db, "fixture", ["KU091"]);
  assert.ok(
    economy.every(
      (s) =>
        s && s.rows.length > 0 && s.rows.every((r) => r.areaCode === "KU091"),
    ),
  );
  const economyReads = queries
    .slice(economyStart)
    .filter((sql) => sql.includes('"StatisticObservation"'));
  assert.equal(economyReads.length, 3);
  assert.ok(economyReads.every((sql) => /\bLIMIT\s+\$\d+/i.test(sql)));
  const catalogue = await db.ptvCatalogue.findUniqueOrThrow({
    where: { key: "finland-v1-fixture" },
  });
  assert.ok(catalogue.currentBuildId);
  const buildId = catalogue.currentBuildId;
  const services = await db.ptvEntity.findMany({
    where: { buildId, entity: "service" },
    take: 2,
  });
  assert.equal(services.length, 2);
  await db.ptvEntity.createMany({
    data: services.flatMap((service, index) =>
      Array.from({ length: index === 0 ? 40 : 2 }, (_, i) => ({
        buildId,
        entity: "connection",
        contentId: "budget-" + index + "-" + String(i).padStart(3, "0"),
        serviceId: service.contentId,
        channelId: "synthetic-channel",
        name: "Read budget fixture",
        searchText: "",
        areaType: "WholeCountry",
        municipalities: [],
        regions: [],
        counties: [],
        payload: {},
      })),
    ),
  });
  const expansion = await readServiceConnections(
    db,
    buildId,
    services.map((s) => s.contentId),
  );
  assert.equal(expansion.truncated, true);
  assert.ok(expansion.connections.length <= 10);
  assert.equal(
    expansion.connections.filter((c) => c.serviceId === services[0].contentId)
      .length,
    5,
  );
  assert.ok(
    expansion.connections.some((c) => c.serviceId === services[1].contentId),
    "A high-degree service must not crowd out another card",
  );
  await assert.rejects(
    readServiceConnections(
      db,
      buildId,
      Array.from({ length: 21 }, (_, i) => String(i)),
    ),
    /read budget/,
  );
  const start = queries.length;
  await readComparison(db, "fixture", ["KU091", "KU837"]);
  const comparisonReads = queries
    .slice(start)
    .filter((sql) => sql.includes('"StatisticObservation"'));
  assert.equal(comparisonReads.length, 3);
  assert.ok(
    comparisonReads.every(
      (sql) => /\bLIMIT\s+\$\d+/i.test(sql) && sql.includes('"areaCode" IN'),
    ),
  );
  const languageCatalogue = await readComparisonLanguageCatalogue(
    db,
    "fixture",
  );
  assert.ok(languageCatalogue);
  const languageStart = queries.length;
  await readComparisonLanguageRows(
    db,
    languageCatalogue.versionId,
    ["KU091", "KU837"],
    "2025",
    ["en", "ru", "uk"],
  );
  const languageReads = queries
    .slice(languageStart)
    .filter((sql) => sql.includes('"StatisticObservation"'));
  assert.equal(languageReads.length, 1);
  assert.ok(
    /\bLIMIT\s+\$\d+/i.test(languageReads[0]) &&
      languageReads[0].includes('"areaCode" IN') &&
      languageReads[0].includes('"languageCode" IN') &&
      languageReads[0].includes('"period" IN'),
  );
  console.log(
    "PASS database-enforced read limits, large fixture overflow, selected-area isolation and admin row budget",
  );
}
