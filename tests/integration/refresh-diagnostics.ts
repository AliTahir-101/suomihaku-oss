import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { runJobTick } from "../../src/lib/jobs";
import { refreshHealth } from "../../src/lib/refresh-health";

export async function verifyRefreshDiagnostics(db: PrismaClient) {
  const lines: string[] = [];
  const originalLog = console.error;
  console.error = (line: string) => {
    lines.push(line);
  };
  const previousEnvironment = process.env.APP_ENV;
  process.env.APP_ENV = "local";
  try {
    const run = await db.jobRun.create({
      data: {
        jobKey: "fmi-weather-history",
        sourceMode: "live",
        requestedBy: "diagnostics-fixture",
        status: "queued",
        result: { nextYear: 3 },
      },
    });
    const failingDb = db.$extends({
      query: {
        appMetadata: {
          async findUnique({ args, query }) {
            if (args.where.key === "weather-history-local")
              throw Object.assign(
                new Error("Key (email)=(private@example.test) token=secret"),
                {
                  name: "PrismaClientKnownRequestError",
                  code: "P2010",
                  meta: { code: "42501", table: "WeatherHistoryDay" },
                },
              );
            return query(args);
          },
        },
      },
    });
    await runJobTick(failingDb as unknown as PrismaClient);
    const failed = await db.jobRun.findUniqueOrThrow({ where: { id: run.id } });
    assert.equal(failed.errorCode, "IMPORT_FAILED");
    assert.equal(failed.status, "failed");
    assert.equal(failed.claimToken, null);
    assert.deepEqual(failed.result, {
      nextYear: 3,
      failure: {
        errorName: "PrismaClientKnownRequestError",
        prismaCode: "P2010",
        sqlState: "42501",
        table: "WeatherHistoryDay",
        detail: "Database permission denied",
      },
    });
    assert.deepEqual(
      (await refreshHealth(db)).failures.find((f) => f.id === run.id)?.failure,
      (failed.result as { failure: unknown }).failure,
    );
    const expired = await db.jobRun.create({
      data: {
        jobKey: "fmi-weather-history",
        sourceMode: "live",
        requestedBy: "diagnostics-fixture",
        status: "running",
        claimToken: "expired",
        leaseUntil: new Date(0),
      },
    });
    await runJobTick(db);
    const logged = lines.map((line) => JSON.parse(line));
    assert.equal(logged.filter((line) => line.runId === run.id).length, 1);
    assert.ok(
      logged.some(
        (line) =>
          line.runId === expired.id && line.errorCode === "LEASE_EXPIRED",
      ),
    );
    assert.doesNotMatch(lines.join(""), /private@|token=|secret|Key \(/);
    const success = await db.jobRun.create({
      data: {
        jobKey: "fmi-weather-history",
        sourceMode: "live",
        requestedBy: "diagnostics-fixture",
        status: "succeeded",
        createdAt: new Date(Date.now() + 1000),
      },
    });
    assert.ok(
      !(await refreshHealth(db)).failures.some(
        (f) => f.jobKey === success.jobKey,
      ),
      "success clears old failure alerts",
    );
  } finally {
    console.error = originalLog;
    if (previousEnvironment === undefined)
      Reflect.deleteProperty(process.env, "APP_ENV");
    else process.env.APP_ENV = previousEnvironment;
  }
  console.log(
    "PASS structured job failure persistence, preserved progress, lease logs and latest-run health",
  );
}
