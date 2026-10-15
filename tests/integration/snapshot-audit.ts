import assert from "node:assert/strict";
import pg from "pg";
import type { PrismaClient } from "@prisma/client";
import { readSnapshotAudit } from "../../scripts/snapshot-audit-reader";
export async function verifySnapshotAudit(
  db: PrismaClient,
  connectionString: string,
) {
  await db.statisticDataset.create({ data: { key: "audit-fixture" } });
  for (let i = 0; i < 5; i++)
    await db.statisticVersion.create({
      data: {
        id: "audit-" + i,
        datasetKey: "audit-fixture",
        contentHash: i === 4 ? "capture:active" : "hash-" + i,
        sourceMode: "fixture",
        sourceUpdatedAt: new Date("2024-01-01"),
        retrievedAt: new Date("2024-01-01"),
        publishedAt: new Date("2024-01-0" + (i + 1)),
        metadata: {},
      },
    });
  await db.statisticDataset.update({
    where: { key: "audit-fixture" },
    data: { currentVersionId: "audit-3" },
  });
  await db.ptvCatalogue.create({ data: { key: "audit-ptv" } });
  await db.ptvBuild.create({
    data: {
      id: "audit-failed",
      catalogueKey: "audit-ptv",
      status: "failed",
      startedAt: new Date("2020-01-01"),
    },
  });
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    const report = await readSnapshotAudit(client);
    assert.deepEqual(
      report.snapshots
        .filter((r) => r.catalogue === "audit-fixture" && r.reviewCandidate)
        .map((r) => r.id),
      ["audit-0"],
    );
    assert.equal(
      report.snapshots.find((r) => r.id === "audit-4")?.reason,
      "incomplete-or-recoverable",
    );
    assert.equal(
      report.snapshots.find((r) => r.id === "audit-failed")?.reason,
      "incomplete-or-recoverable",
    );
    assert.ok(BigInt(report.databaseBytes) > 0n);
    assert.ok(report.storage.some((r) => r.table === "StatisticObservation"));
    assert.equal(
      await db.statisticVersion.count({
        where: { datasetKey: "audit-fixture" },
      }),
      5,
    );
    assert.equal(
      (
        await db.statisticDataset.findUniqueOrThrow({
          where: { key: "audit-fixture" },
        })
      ).currentVersionId,
      "audit-3",
    );
  } finally {
    await client.end();
  }
}
