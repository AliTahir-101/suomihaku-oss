import assert from "node:assert/strict";
import type { PrismaClient, Prisma } from "@prisma/client";
import { readComparison } from "../../src/lib/statistics/read-comparison";
import { commonComparisonYears } from "../../src/lib/statistics/comparison";
export async function verifyComparison(db: PrismaClient) {
  const snapshots = await readComparison(db, "fixture", ["KU091", "KU837"]);
  assert.equal(snapshots.length, 3);
  assert.ok(
    snapshots.every((s) =>
      s.rows.every((r) => ["KU091", "KU837"].includes(r.areaCode)),
    ),
  );
  assert.equal(commonComparisonYears(snapshots, ["KU091", "KU837"]).length, 6);
  const v = await db.statisticVersion.findUniqueOrThrow({
    where: { id: snapshots[0].versionId },
  });
  try {
    await db.statisticVersion.update({
      where: { id: v.id },
      data: {
        metadata: { ...(v.metadata as object), classification: "alue_old" },
      },
    });
    await assert.rejects(
      readComparison(db, "fixture", ["KU091", "KU837"]),
      /COMPARISON_CLASSIFICATION/,
    );
  } finally {
    await db.statisticVersion.update({
      where: { id: v.id },
      data: { metadata: v.metadata as Prisma.InputJsonValue },
    });
  }
  const population = await db.statisticObservation.findFirstOrThrow({
    where: { versionId: v.id },
  });
  await assert.rejects(
    db.statisticObservation.update({
      where: {
        versionId_coordinate: {
          versionId: v.id,
          coordinate: population.coordinate,
        },
      },
      data: { value: "100.5" },
    }),
  );
  const ageId = snapshots.find((s) => s.kind === "age")!.versionId;
  const row = await db.statisticObservation.findFirstOrThrow({
    where: { versionId: ageId },
  });
  await assert.rejects(
    db.$transaction(async (tx) => {
      const updated = await tx.statisticObservation.update({
        where: {
          versionId_coordinate: {
            versionId: ageId,
            coordinate: row.coordinate,
          },
        },
        data: { value: "13.051234567891" },
      });
      assert.equal(updated.value?.toString(), "13.051234567891");
      throw Error("precision rollback");
    }),
    /precision rollback/,
  );
  const unchanged = await db.statisticObservation.findUniqueOrThrow({
    where: {
      versionId_coordinate: { versionId: ageId, coordinate: row.coordinate },
    },
  });
  assert.equal(unchanged.value?.toString(), row.value?.toString());
}
