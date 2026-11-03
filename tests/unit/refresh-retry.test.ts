import test from "node:test";
import assert from "node:assert/strict";
import type { Prisma, PrismaClient } from "@prisma/client";
import { queueJob, jobKeys } from "../../src/lib/jobs";
import { readFileSync } from "node:fs";
import {
  parseRetry,
  retryTime,
  retryable,
  scheduleFailedRetry,
  type RetryState,
} from "../../src/lib/refresh-retry";
import { historyRefreshPlan } from "../../src/lib/weather/history-policy";

const now = Date.parse("2026-11-03T02:00:00Z");
const base: RetryState = {
  runId: "run",
  revision: 0,
  periodEnd: now + 24 * 3600000,
  retries: 0,
  retryAt: null,
};
void test("scheduled retries are 1h, 4h, 8h, at most three inside the original period", () => {
  let time = now;
  for (const [retries, hours] of [1, 4, 8].entries()) {
    assert.equal(
      retryTime({ ...base, retries }, "IMPORT_FAILED", time),
      time + hours * 3600000,
    );
    time += hours * 3600000;
  }
  assert.equal(retryTime({ ...base, retries: 3 }, "IMPORT_FAILED", time), null);
  assert.equal(
    retryTime(base, "IMPORT_FAILED", base.periodEnd - 3600000),
    null,
  );
  assert.equal(parseRetry("garbage"), null);
  assert.equal(parseRetry(JSON.stringify({ ...base, retries: -1 })), null);
});
void test("quarantine, policy and schema failures never get automatic retries", () => {
  for (const code of [
    "PTV_REMOVAL_REVIEW",
    "PTV_QUARANTINE",
    "WEATHER_INITIAL_IMPORT_REQUIRED",
    "WEATHER_CATCHUP_REQUIRED",
    "WEATHER_COVERAGE_REGRESSION",
    "SCHEMA_CHANGED",
    "PTV_SCHEMA",
    "INGEST_LOCAL_ONLY",
    "NEW_UNKNOWN_CODE",
  ])
    assert.equal(retryable(code), false, code);
});
void test("weather retries preserve the next 04:00 Helsinki anchor, including DST", () => {
  for (const date of [
    "2026-03-28T02:00:00Z",
    "2026-10-24T01:00:00Z",
    "2026-11-03T02:00:00Z",
  ]) {
    const time = Date.parse(date),
      periodEnd = Date.parse(historyRefreshPlan(time).nextRun);
    assert.ok(retryTime({ ...base, periodEnd }, "FMI_HTTP", time)! < periodEnd);
    assert.equal(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Helsinki",
        hour: "2-digit",
        hourCycle: "h23",
      }).format(periodEnd),
      "04",
    );
  }
});
void test("durable retry fences manual runs, disabled/edited schedules, duplicate failures and late completions", async () => {
  let state = { ...base },
    enabled = true,
    revision = 0,
    due = base.periodEnd,
    updates = 0;
  const tx = {
    $queryRaw: async () => [{ enabled, revision, nextRunAt: new Date(due) }],
    appMetadata: {
      findUnique: async () => ({ value: JSON.stringify(state) }),
      update: async (args: { data: { value: string } }) => {
        state = JSON.parse(args.data.value);
      },
    },
    jobSchedule: {
      update: async (args: { data: { nextRunAt: Date } }) => {
        updates++;
        due = args.data.nextRunAt.getTime();
      },
    },
  } as unknown as Prisma.TransactionClient;
  await scheduleFailedRetry(
    tx,
    { id: "manual", jobKey: "job" },
    "IMPORT_FAILED",
    now,
  );
  enabled = false;
  await scheduleFailedRetry(
    tx,
    { id: "run", jobKey: "job" },
    "IMPORT_FAILED",
    now,
  );
  enabled = true;
  revision = 1;
  await scheduleFailedRetry(
    tx,
    { id: "run", jobKey: "job" },
    "IMPORT_FAILED",
    now,
  );
  assert.equal(updates, 0);
  revision = 0;
  await scheduleFailedRetry(
    tx,
    { id: "run", jobKey: "job" },
    "IMPORT_FAILED",
    now,
  );
  assert.equal(updates, 1);
  assert.equal(state.retries, 1);
  assert.equal(due, now + 3600000);
  await scheduleFailedRetry(
    tx,
    { id: "run", jobKey: "job" },
    "IMPORT_FAILED",
    now,
  );
  assert.equal(updates, 1);
  state = { ...base };
  due = base.periodEnd + 1;
  await scheduleFailedRetry(
    tx,
    { id: "run", jobKey: "job" },
    "IMPORT_FAILED",
    now,
  );
  assert.equal(updates, 1);
});

void test("queue preserves retry count/anchor, then coalesces a missed retry from the original period", async () => {
  const time = Date.now();
  for (const late of [false, true]) {
    const periodEnd = time + (late ? -1 : 24) * 3600000;
    const due = time - 2 * 3600000;
    let value = JSON.stringify({
      ...base,
      periodEnd,
      retryAt: due,
      retries: 2,
    });
    let next: Date | null = null;
    const tx = {
      $queryRaw: async () => [
        {
          enabled: true,
          revision: 0,
          nextRunAt: new Date(due),
          intervalHours: 168,
          sourceMode: "fixture",
        },
      ],
      jobRun: {
        findFirst: async () => null,
        create: async () => ({ id: "retry-run" }),
      },
      appMetadata: {
        findUnique: async () => ({ value }),
        upsert: async (args: { update: { value: string } }) => {
          value = args.update.value;
        },
      },
      jobSchedule: {
        update: async (args: { data: { nextRunAt: Date } }) => {
          next = args.data.nextRunAt;
        },
      },
      auditEvent: { create: async () => ({}) },
    };
    const db = {
      $transaction: async (work: (tx: unknown) => Promise<unknown>) => work(tx),
    } as unknown as PrismaClient;
    await queueJob(db, "scheduler", true, "statfin-population-import");
    const saved = parseRetry(value)!;
    assert.equal(saved.runId, "retry-run");
    assert.equal(saved.retries, late ? 0 : 2);
    assert.equal(saved.periodEnd, late ? periodEnd + 168 * 3600000 : periodEnd);
    assert.equal(saved.retryAt, null);
    assert.equal((next as Date | null)?.getTime(), saved.periodEnd);
  }
});

void test("every runnable job is present in the audit and has a shared failure/queue path", () => {
  const audit = readFileSync(
    new URL("../../docs/REFRESH_JOB_AUDIT.md", import.meta.url),
    "utf8",
  );
  for (const key of jobKeys) assert.ok(audit.includes(`| ${key} |`), key);
  assert.equal(jobKeys.length, 18);
});
import { sweepExpiredJobRuns } from "../../src/lib/jobs";
void test("PTV expired claims requeue at most three times with staging preserved; others keep scheduled retries", async (t) => {
  t.mock.method(console, "error", () => {});
  for (const count of [0, 1, 2, 3]) {
    let requeues = 0,
      scheduleChecks = 0;
    const tx = {
      $queryRaw: async (sql: TemplateStringsArray) => {
        if (sql.join("").includes('UPDATE "JobRun"'))
          return [
            {
              id: "expired",
              jobKey: "ptv-finland-import",
              sourceMode: "fixture",
              result: { ptvLeaseRecoveries: count },
            },
          ];
        scheduleChecks++;
        return []; // disabled schedule; must not invent an ordinary retry
      },
      ptvBuild: {
        findFirst: async (args: {
          where: { captureVersion: number; startedAt: { gte: Date } };
        }) => {
          assert.equal(args.where.captureVersion, 3);
          assert.ok(
            Date.now() - args.where.startedAt.gte.getTime() <=
              14 * 86400000 + 1000,
          );
          return { id: "staging" };
        },
      },
      $executeRaw: async (sql: TemplateStringsArray, value: number) => {
        assert.match(sql.join("?"), /status='queued'/);
        assert.equal(value, count + 1);
        requeues++;
        return 1;
      },
    };
    const db = {
      $transaction: async (run: (client: typeof tx) => Promise<unknown>) =>
        run(tx),
    } as unknown as PrismaClient;
    await sweepExpiredJobRuns(db);
    assert.equal(requeues, count < 3 ? 1 : 0);
    assert.equal(scheduleChecks, count < 3 ? 0 : 1);
  }
});
