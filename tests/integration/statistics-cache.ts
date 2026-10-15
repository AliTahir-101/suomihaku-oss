import assert from "node:assert/strict";
import type { PrismaClient, Prisma } from "@prisma/client";
import { readPublishedSnapshot } from "../../src/lib/statistics/read-snapshot";
import { readComparison } from "../../src/lib/statistics/read-comparison";
import {
  readComparisonLanguageCatalogue,
  readComparisonLanguageRows,
} from "../../src/lib/statistics/read-comparison-languages";
import { datasetKey } from "../../src/lib/statistics/catalogue";
// Called under the disposable-database cache harness, never against remote data.
export async function verifyStatisticsCache(
  db: PrismaClient,
  queries: string[],
) {
  const key = "cache-precision-fixture";
  await db.statisticDataset.create({ data: { key } });
  const makeVersion = async (hash: string, value: string) => {
    const v = await db.statisticVersion.create({
      data: {
        datasetKey: key,
        contentHash: hash,
        sourceMode: "fixture",
        sourceUpdatedAt: new Date(),
        retrievedAt: new Date(),
        metadata: {},
      },
    });
    await db.statisticObservation.createMany({
      data: [
        {
          versionId: v.id,
          coordinate: "1",
          period: "2025",
          areaCode: "KU091",
          measureCode: "vaesto_alle15_p",
          value,
          status: "observed",
        },
        {
          versionId: v.id,
          coordinate: "2",
          period: "2025",
          areaCode: "KU837",
          measureCode: "vaesto_alle15_p",
          value: null,
          status: "suppressed",
        },
      ],
    });
    return v;
  };
  const a = await makeVersion("a", "13.051234567891");
  await db.statisticDataset.update({
    where: { key },
    data: { currentVersionId: a.id },
  });
  const first = await readPublishedSnapshot(db, key, 10);
  assert.equal(first?.currentVersion.observations[0].value, "13.051234567891");
  queries.length = 0;
  assert.deepEqual(await readPublishedSnapshot(db, key, 10), first);
  assert.ok(
    !queries.some((q) => q.includes('FROM "public"."StatisticObservation"')),
  );
  assert.ok(queries.some((q) => q.includes('"StatisticDataset"')));
  assert.equal(first?.currentVersion.observations[1].value, null);
  assert.equal(first?.currentVersion.observations[1].status, "suppressed");
  await assert.rejects(readPublishedSnapshot(db, key, 1), /limit/);
  assert.equal(
    (await readPublishedSnapshot(db, key, 10, "KU091"))?.currentVersion
      .observations.length,
    1,
  );
  const checked = new Date("2026-10-14T00:00:00Z");
  await db.statisticDataset.update({
    where: { key },
    data: { lastCheckedAt: checked },
  });
  assert.equal(
    (await readPublishedSnapshot(db, key, 10))?.lastCheckedAt?.toISOString(),
    checked.toISOString(),
  );
  const b = await makeVersion("b", "14.123456789012");
  assert.equal(
    (await readPublishedSnapshot(db, key, 10))?.currentVersion.id,
    a.id,
    "unpublished version does not invalidate last-good data",
  );
  await db.statisticDataset.update({
    where: { key },
    data: { currentVersionId: b.id },
  });
  assert.equal(
    (await readPublishedSnapshot(db, key, 10))?.currentVersion.observations[0]
      .value,
    "14.123456789012",
  );

  const codes = ["KU091", "KU837"];
  const before = await readComparison(db, "fixture", codes);
  queries.length = 0;
  assert.deepEqual(
    await readComparison(db, "fixture", [...codes].reverse()),
    before,
  );
  assert.ok(
    !queries.some((q) => q.includes('FROM "public"."StatisticObservation"')),
    "comparison hits avoid observations",
  );
  const ageKey = datasetKey("fixture", "age");
  const original = await db.statisticDataset.findUniqueOrThrow({
    where: { key: ageKey },
    include: { currentVersion: true },
  });
  const v = original.currentVersion!;
  try {
    const revision = await db.statisticVersion.create({
      data: {
        datasetKey: ageKey,
        contentHash: "cache-revision",
        sourceMode: v.sourceMode,
        sourceUpdatedAt: v.sourceUpdatedAt,
        retrievedAt: v.retrievedAt,
        metadata: v.metadata as Prisma.InputJsonValue,
      },
    });
    await db.statisticObservation.create({
      data: {
        versionId: revision.id,
        coordinate: "1",
        period: "2025",
        areaCode: "KU091",
        measureCode: "vaesto_alle15_p",
        value: "14.123456789012",
        status: "observed",
      },
    });
    await db.statisticDataset.update({
      where: { key: ageKey },
      data: { currentVersionId: revision.id },
    });
    queries.length = 0;
    const after = await readComparison(db, "fixture", codes);
    assert.equal(
      after.find((s) => s.kind === "age")?.rows[0].value,
      "14.123456789012",
    );
    assert.deepEqual(
      after.filter((s) => s.kind !== "age"),
      before.filter((s) => s.kind !== "age"),
    );
    assert.equal(
      queries.filter((q) => q.includes('FROM "public"."StatisticObservation"'))
        .length,
      1,
      "only changed dataset reread",
    );
  } finally {
    await db.statisticDataset.update({
      where: { key: ageKey },
      data: { currentVersionId: v.id },
    });
  }
  const language = await readComparisonLanguageCatalogue(db, "fixture");
  assert.ok(language);
  const rows = await readComparisonLanguageRows(
    db,
    language.versionId,
    codes,
    "2025",
    ["fi", "en"],
  );
  queries.length = 0;
  assert.deepEqual(
    await readComparisonLanguageRows(
      db,
      language.versionId,
      [...codes].reverse(),
      "2025",
      ["en", "fi"],
    ),
    rows,
  );
  assert.equal(queries.length, 0);
  console.log(
    "PASS statistics cache: exact decimals/null/status, row budgets, filters, fresh checked date, publication switch and independent comparison invalidation",
  );
}

