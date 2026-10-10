import { queueJob, runJobTick } from "../../src/lib/jobs";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { importPopulation } from "../../src/lib/statistics/import";
import { originFixture } from "../../src/lib/statistics/origin-fixtures";
import { originKey } from "../../src/lib/statistics/origins";
export async function verifyOrigins(db: PrismaClient) {
  const first = await importPopulation(db, {
    mode: "fixture",
    scope: "arrivals",
    year: "2025",
  });
  const repeat = await importPopulation(db, {
    mode: "fixture",
    scope: "arrivals",
    year: "2025",
  });
  assert.equal(first.versionId, repeat.versionId);
  assert.equal(repeat.published, false);
  const before = await db.statisticDataset.findUniqueOrThrow({
    where: { key: originKey("arrivals", "2025", "fixture") },
  });
  const read = originFixture("arrivals", "2025");
  await assert.rejects(
    importPopulation(db, {
      mode: "fixture",
      scope: "arrivals",
      year: "2025",
      read: async (q) => {
        if (q) throw Error("SOURCE_NETWORK");
        return read(q);
      },
    }),
    /SOURCE_NETWORK/,
  );
  assert.equal(
    (
      await db.statisticDataset.findUniqueOrThrow({
        where: { key: before.key },
      })
    ).currentVersionId,
    first.versionId,
  );
  await assert.rejects(
    importPopulation(db, {
      mode: "fixture",
      scope: "arrivals",
      year: "2025",
      job: { id: "not-running", claim: "stale" },
    }),
    /JOB_LEASE_LOST/,
  );
  assert.equal(
    await db.statisticDataset.findUnique({
      where: { key: originKey("arrivals", "2025", "live") },
    }),
    null,
  );
  // This suite uses an invocation-owned disposable database, not the preview database.
  await db.jobSchedule.updateMany({ data: { enabled: false } });
  await db.jobRun.deleteMany();
  const runId = await queueJob(
    db,
    "integration-admin",
    false,
    "statfin-origins-arrivals",
    "fixture",
  );
  await runJobTick(db);
  const pending = await db.jobRun.findUniqueOrThrow({ where: { id: runId! } });
  assert.equal(pending.status, "queued");
  assert.equal((pending.result as { nextYear: number }).nextYear, 1);
  await runJobTick(db);
  const next = await db.jobRun.findUniqueOrThrow({ where: { id: runId! } });
  assert.equal((next.result as { nextYear: number }).nextYear, 2);
  await db.jobRun.update({
    where: { id: runId! },
    data: { result: { nextYear: 5 } },
  });
  await runJobTick(db);
  assert.equal(
    (await db.jobRun.findUniqueOrThrow({ where: { id: runId! } })).status,
    "succeeded",
  );
  const rows = await db.statisticObservation.findMany({
    where: { versionId: first.versionId!, areaCode: "SSS", countryCode: "SSS" },
  });
  assert.equal(rows.length, 9);
  assert.equal(
    rows.find((r) => r.ageCode === "SSS")?.value?.toString(),
    String(
      rows
        .filter((r) => r.ageCode !== "SSS")
        .reduce((s, r) => s + Number(r.value), 0),
    ),
  );
}
