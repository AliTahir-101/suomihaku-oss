import { idleUntil, idleLimitMs } from "../../src/lib/refresh-wake";
import {
  reportRefreshFailures,
  refreshHealth,
} from "../../src/lib/refresh-health";
import { helsinkiDay } from "../../src/lib/refresh-permissions";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { reserveEmailSend } from "../../src/lib/auth-rate";
import {
  queueJob,
  configureJob,
  runJobTick,
  populationJob,
} from "../../src/lib/jobs";
export async function verifyIdentityJobs(db: PrismaClient) {
  const adapter = PrismaAdapter(db);
  const key = { identifier: "single@example.test", token: "hashed-test-token" };
  await adapter.createVerificationToken!({
    ...key,
    expires: new Date(Date.now() + 60000),
  });
  const uses = await Promise.all([
    adapter.useVerificationToken!(key),
    adapter.useVerificationToken!(key),
  ]);
  assert.equal(
    uses.filter(Boolean).length,
    1,
    "atomic single-use verification token",
  );
  const sends = await Promise.allSettled(
    Array.from({ length: 10 }, () =>
      reserveEmailSend(db, "rate@example.test", "isolated"),
    ),
  );
  assert.equal(
    sends.filter((result) => result.status === "fulfilled").length,
    5,
    "concurrent email limit",
  );
  const ids = await Promise.all(
    Array.from({ length: 8 }, () => queueJob(db, "test-actor")),
  );
  assert.equal(new Set(ids).size, 1, "only one active job");
  const runs = await Promise.all([runJobTick(db), runJobTick(db)]);
  assert.equal(runs.filter(Boolean).length, 1, "only one claim");
  assert.equal(
    (await db.jobRun.findUniqueOrThrow({ where: { id: ids[0]! } })).status,
    "succeeded",
  );
  await configureJob(db, "test-actor", {
    enabled: true,
    intervalHours: 24,
    revision: 0,
  });
  await assert.rejects(
    configureJob(db, "test-actor", {
      enabled: false,
      intervalHours: 24,
      revision: 0,
    }),
    "stale edit rejected",
  );
  await assert.rejects(
    configureJob(db, "test-actor", {
      enabled: true,
      intervalHours: 1,
      revision: 1,
    }),
    "unsafe frequency rejected",
  );
  await db.jobSchedule.update({
    where: { key: populationJob },
    data: { nextRunAt: new Date(0) },
  });
  await runJobTick(db);
  assert.equal(
    await db.jobRun.count({ where: { status: "succeeded" } }),
    2,
    "due schedule executes",
  );
  await db.jobSchedule.update({
    where: { key: populationJob },
    data: { enabled: false },
  });
  const crashed = await db.jobRun.create({
    data: {
      jobKey: populationJob,
      status: "running",
      requestedBy: "test",
      leaseUntil: new Date(0),
      claimToken: "stale",
    },
  });
  await runJobTick(db);
  assert.equal(
    (await db.jobRun.findUniqueOrThrow({ where: { id: crashed.id } }))
      .errorCode,
    "LEASE_EXPIRED",
  );
  assert.equal((await refreshHealth(db)).runnerStale, false);
  let sent = 0;
  const fakeSend = async () => {
    sent++;
  };
  await Promise.all(
    Array.from({ length: 4 }, () =>
      reportRefreshFailures(db, {
        recipient: "contributor@example.test",
        key: "test-only",
        send: fakeSend,
      }),
    ),
  );
  assert.equal(sent, 1, "concurrent alerts are durably deduplicated");
  assert.ok(
    (await refreshHealth(db)).failures.some((f) => f.id === crashed.id),
  );
  await db.appMetadata.delete({
    where: { key: "refresh-alert:" + helsinkiDay() },
  });
  let failedAttempts = 0;
  const failSend = async () => {
    failedAttempts++;
    throw Error("simulated provider timeout");
  };
  await reportRefreshFailures(db, {
    recipient: "contributor@example.test",
    key: "test-only",
    send: failSend,
  });
  await reportRefreshFailures(db, {
    recipient: "contributor@example.test",
    key: "test-only",
    send: failSend,
  });
  assert.equal(
    failedAttempts,
    1,
    "ambiguous delivery failure does not cause duplicate sends",
  );
  assert.equal(
    (
      await db.appMetadata.findUniqueOrThrow({
        where: {
          key: "refresh-alert:" + helsinkiDay(),
        },
      })
    ).value,
    "delivery-failed",
  );
  const held = await db.providerLease.upsert({
    where: { key: "job-runner" },
    create: {
      key: "job-runner",
      token: "other-runner",
      expiresAt: new Date(Date.now() + 60000),
    },
    update: { token: "other-runner", expiresAt: new Date(Date.now() + 60000) },
  });
  assert.ok(held);
  assert.equal(await runJobTick(db), false, "another runner holds the lease");
  await db.providerLease.update({
    where: { key: "job-runner" },
    data: { token: null, expiresAt: new Date(0) },
  });
  const stale = await db.jobRun.updateMany({
    where: { id: crashed.id, status: "running", claimToken: "stale" },
    data: { status: "succeeded" },
  });
  assert.equal(stale.count, 0, "expired worker cannot publish completion");
  const idle = await idleUntil(db);
  assert.equal(
    idle.nextCheckAt - idle.checkedAt,
    idleLimitMs,
    "empty queue permits bounded sleep",
  );
  await db.jobSchedule.update({
    where: { key: populationJob },
    data: { enabled: true, nextRunAt: new Date(0) },
  });
  const due = await idleUntil(db);
  assert.equal(
    due.nextCheckAt,
    due.checkedAt,
    "due schedule cannot be deferred",
  );
  await db.jobSchedule.update({
    where: { key: populationJob },
    data: { enabled: false },
  });
  await db.providerLease.update({
    where: { key: "job-runner" },
    data: { token: "test-other", expiresAt: new Date(Date.now() + 60_000) },
  });
  const busy = await idleUntil(db);
  assert.equal(
    busy.nextCheckAt,
    busy.checkedAt,
    "concurrent runner cannot be put to sleep",
  );
  await db.providerLease.update({
    where: { key: "job-runner" },
    data: { token: null, expiresAt: new Date(0) },
  });
  // A healthy day claims the all-clear key, never the failure-alert key, so a
  // later problem alert the same day is not suppressed. We make the refresh
  // view read clean (supersede any failed latest run with a success, silence
  // every schedule so nothing is stale), then restore all of it afterwards.
  const okKey = "refresh-ok:" + helsinkiDay();
  const alertKey = "refresh-alert:" + helsinkiDay();
  const scheduleState = await db.jobSchedule.findMany({
    select: { key: true, enabled: true },
  });
  const superseded: string[] = [];
  for (const failure of (await refreshHealth(db)).failures) {
    const success = await db.jobRun.create({
      data: {
        jobKey: failure.jobKey,
        status: "succeeded",
        requestedBy: "ok-fixture",
        finishedAt: new Date(),
      },
    });
    superseded.push(success.id);
  }
  await db.jobSchedule.updateMany({ data: { enabled: false } });
  await db.appMetadata.deleteMany({
    where: { key: { in: [okKey, alertKey] } },
  });
  try {
    const clear = await refreshHealth(db);
    assert.equal(clear.failures.length, 0, "healthy view has no failures");
    assert.equal(clear.stale.length, 0, "healthy view has no stale jobs");
    let okSends = 0;
    const okSend = async () => {
      okSends++;
    };
    await reportRefreshFailures(db, {
      recipient: "contributor@example.test",
      key: "test-only",
      send: okSend,
    });
    assert.equal(okSends, 1, "a healthy day sends one all-clear");
    assert.equal(
      (await db.appMetadata.findUniqueOrThrow({ where: { key: okKey } }))
        .value,
      "sent",
      "the all-clear claims the refresh-ok key",
    );
    assert.equal(
      await db.appMetadata.findUnique({ where: { key: alertKey } }),
      null,
      "a healthy day never claims the failure-alert key",
    );
    await reportRefreshFailures(db, {
      recipient: "contributor@example.test",
      key: "test-only",
      send: okSend,
    });
    assert.equal(okSends, 1, "the all-clear is durably deduplicated per day");
  } finally {
    if (superseded.length)
      await db.jobRun.deleteMany({ where: { id: { in: superseded } } });
    for (const schedule of scheduleState)
      await db.jobSchedule.update({
        where: { key: schedule.key },
        data: { enabled: schedule.enabled },
      });
    await db.appMetadata.deleteMany({
      where: { key: { in: [okKey, alertKey] } },
    });
  }
  console.log(
    "PASS single-use tokens, concurrent send limits, queue deduplication, schedule revision, due jobs and stale claims",
  );
}
