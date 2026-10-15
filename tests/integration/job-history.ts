import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { jobHistory } from "../../src/lib/job-history";
export async function verifyJobHistory(db: PrismaClient) {
  const key = "history-test";
  await db.jobSchedule.create({ data: { key } });
  await db.jobSchedule.create({ data: { key: "history-queued" } });
  await db.jobRun.create({
    data: {
      id: "history-queued",
      jobKey: "history-queued",
      requestedBy: "test",
      status: "queued",
      createdAt: new Date("2000-01-01"),
    },
  });
  const beforeAudit = await db.auditEvent.count();
  const beforeVersions = await db.statisticVersion.count();
  const beforeBuilds = await db.ptvBuild.count();
  const old = new Date(Date.now() - 40 * 86400000);
  for (let i = 0; i < 8; i++)
    await db.jobRun.create({
      data: {
        id: `history-${i}`,
        jobKey: key,
        requestedBy: "test",
        status: "succeeded",
        createdAt: new Date(old.getTime() + i * 1000),
        finishedAt: old,
      },
    });
  for (const [id, data] of Object.entries({
    active: { status: "running" },

    failed: { status: "failed", finishedAt: new Date() },
    pending: { status: "failed", finishedAt: old, result: { pending: true } },
    checkpoint: { status: "failed", finishedAt: old, result: { nextYear: 2 } },
    claimed: { status: "succeeded", finishedAt: old, claimToken: "claim" },
    incomplete: { status: "failed" },
    live: { status: "succeeded", finishedAt: old, sourceMode: "live" },
  }))
    await db.jobRun.create({
      data: {
        id: `history-${id}`,
        jobKey: key,
        requestedBy: "test",
        createdAt: new Date(old.getTime() - 1000),
        ...data,
      },
    });
  const preview = await jobHistory(db);
  assert.deepEqual(
    preview.candidates.map((r) => r.id),
    ["history-0", "history-1", "history-2"],
  );
  assert.equal(preview.deleted, 0);
  assert.equal(await db.jobRun.count({ where: { jobKey: key } }), 15);
  assert.equal((await jobHistory(db, true)).deleted, 3);
  assert.equal((await jobHistory(db, true)).deleted, 0);
  assert.equal(await db.jobRun.count({ where: { jobKey: key } }), 12);
  // More than one batch never deletes unbounded history.
  for (let i = 0; i < 110; i++)
    await db.jobRun.create({
      data: {
        id: `batch-${i}`,
        jobKey: key,
        requestedBy: "test",
        status: "succeeded",
        createdAt: new Date(old.getTime() - 2000),
        finishedAt: old,
      },
    });
  assert.equal((await jobHistory(db, true)).deleted, 100);
  assert.equal((await jobHistory(db, true)).deleted, 10);
  assert.equal(
    (await db.jobRun.findUniqueOrThrow({ where: { id: "history-queued" } }))
      .status,
    "queued",
  );
  assert.equal(await db.auditEvent.count(), beforeAudit);
  assert.equal(await db.statisticVersion.count(), beforeVersions);
  assert.equal(await db.ptvBuild.count(), beforeBuilds);
  await db.jobRun.delete({ where: { id: "history-queued" } });
  await db.jobSchedule.delete({ where: { key: "history-queued" } });
  await db.jobRun.deleteMany({ where: { jobKey: key } });
  await db.jobSchedule.delete({ where: { key } });
}
