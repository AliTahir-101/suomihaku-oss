import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { queueJob } from "../../src/lib/jobs";
import {
  parseRetry,
  retryKey,
  scheduleFailedRetry,
} from "../../src/lib/refresh-retry";
import { checkRefreshPermissions } from "../../src/lib/refresh-permissions";
import { refreshHealth } from "../../src/lib/refresh-health";

/** Only called by the existing disposable-database harness. No grants/roles. */
export async function verifyRefreshGuards(db: PrismaClient) {
  const key = "statfin-employment-import";
  const original = await db.jobSchedule.findUniqueOrThrow({ where: { key } });
  try {
    const permission = await checkRefreshPermissions(db);
    assert.equal(permission.failed, undefined);
    assert.deepEqual(permission.missing, []);
    assert.deepEqual(await checkRefreshPermissions(db), permission);
    await db.jobSchedule.update({
      where: { key },
      data: {
        enabled: true,
        sourceMode: "fixture",
        nextRunAt: new Date(Date.now() - 1000),
      },
    });
    assert.ok(
      (await refreshHealth(db)).stale.some(
        (j) => j.jobKey === key && j.lastSuccess === null,
      ),
    );
    let run = await queueJob(db, "scheduler", true, key);
    assert.ok(run);
    const state = async () =>
      parseRetry(
        (
          await db.appMetadata.findUniqueOrThrow({
            where: { key: retryKey(key) },
          })
        ).value,
      )!;
    const periodEnd = (await state()).periodEnd;
    for (let retry = 1; retry <= 3; retry++) {
      await db.$transaction(async (tx) => {
        await tx.jobRun.update({
          where: { id: run! },
          data: {
            status: "failed",
            finishedAt: new Date(),
            errorCode: "IMPORT_FAILED",
          },
        });
        await scheduleFailedRetry(
          tx,
          { id: run!, jobKey: key },
          "IMPORT_FAILED",
        );
      });
      const saved = await state();
      assert.equal(saved.retries, retry);
      assert.equal(saved.periodEnd, periodEnd);
      assert.ok(saved.retryAt! < periodEnd);
      // Advance only this disposable schedule's due slot to exercise queueing.
      const due = Date.now() - 1000;
      await db.$transaction(async (tx) => {
        await tx.jobSchedule.update({
          where: { key },
          data: { nextRunAt: new Date(due) },
        });
        await tx.appMetadata.update({
          where: { key: retryKey(key) },
          data: { value: JSON.stringify({ ...saved, retryAt: due }) },
        });
      });
      run = await queueJob(db, "scheduler", true, key);
      assert.ok(run);
      assert.equal((await state()).retries, retry);
      assert.equal(
        (
          await db.jobSchedule.findUniqueOrThrow({ where: { key } })
        ).nextRunAt.getTime(),
        periodEnd,
      );
    }
    await db.$transaction(async (tx) => {
      await tx.jobRun.update({
        where: { id: run! },
        data: { status: "failed", finishedAt: new Date() },
      });
      await scheduleFailedRetry(tx, { id: run!, jobKey: key }, "IMPORT_FAILED");
    });
    assert.equal(
      (await state()).retryAt,
      null,
      "fourth failure waits for the regular slot",
    );
    await db.jobRun.create({
      data: {
        jobKey: key,
        sourceMode: "fixture",
        status: "succeeded",
        requestedBy: "guard-fixture",
        finishedAt: new Date(),
      },
    });
    assert.ok(!(await refreshHealth(db)).stale.some((j) => j.jobKey === key));
  } finally {
    await db.jobSchedule.update({ where: { key }, data: original });
  }
  console.log(
    "PASS permission SQL, daily gate, durable retry queue/anchor/cap and enabled-job staleness",
  );
}
