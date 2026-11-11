import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { runJobTick } from "../../src/lib/jobs";
import { refreshHealth } from "../../src/lib/refresh-health";
import { refreshDiagnostics } from "../../src/lib/refresh-diagnostics";
import { nationalJob, nationalKey } from "../../src/lib/ptv/national-contract";
import {
  PtvReconciliationError,
  type PtvReconciliationDiagnostic,
} from "../../src/lib/ptv/reconciliation-diagnostics";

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

    const ptvRun = await db.jobRun.create({
      data: {
        jobKey: nationalJob,
        sourceMode: "fixture",
        requestedBy: "diagnostics-fixture",
        status: "queued",
        result: { nextPage: 3 },
      },
    });
    const ptv: PtvReconciliationDiagnostic = {
      reason: "verification-rounds-exhausted",
      resource: "connection",
      feed: "current",
      page: 5000,
      attempt: 7,
      expected: 0,
      observed: 500000,
    };
    const privateFields = {
      url: "https://provider.example.test/private?token=ptv-secret",
      contentId: "private-provider-id",
      payload: { email: "private@example.test" },
    };
    const reconciliationError = new PtvReconciliationError(ptv, {
      cause: new Error("provider payload token=ptv-secret"),
    });
    // Simulate a wrapper/provider adding fields after construction. The durable
    // failure boundary must project them out rather than trusting the instance.
    Object.assign(reconciliationError.ptv!, privateFields);
    Object.assign(reconciliationError, privateFields);
    let injected = 0;
    const failingPtvDb = db.$extends({
      query: {
        ptvBuild: {
          async findFirst({ args, query }) {
            if (
              args.where?.catalogueKey === nationalKey("fixture") &&
              args.where.status === "staging"
            ) {
              injected++;
              throw new Error(reconciliationError.message, {
                cause: reconciliationError,
              });
            }
            return query(args);
          },
        },
      },
    });
    // Fixture mode and failure before capture keep this real importer/job path
    // independent of live providers. importNationalPtv adds its own cause layer.
    await runJobTick(failingPtvDb as unknown as PrismaClient);
    assert.equal(injected, 1);
    const ptvFailed = await db.jobRun.findUniqueOrThrow({
      where: { id: ptvRun.id },
    });
    const ptvFailure = { errorName: "Error", ptv };
    assert.equal(ptvFailed.errorCode, "PTV_RECONCILIATION_EXHAUSTED");
    assert.equal(ptvFailed.status, "failed");
    assert.equal(ptvFailed.claimToken, null);
    assert.equal(ptvFailed.leaseUntil, null);
    assert.deepEqual(ptvFailed.result, {
      nextPage: 3,
      failure: ptvFailure,
    });
    const ptvHealth = (await refreshHealth(db)).failures.find(
      (f) => f.id === ptvRun.id,
    );
    assert.equal(ptvHealth?.errorCode, "PTV_RECONCILIATION_EXHAUSTED");
    assert.deepEqual(ptvHealth?.failure, ptvFailure);
    assert.deepEqual(refreshDiagnostics(ptvHealth?.failure), ptvFailure);
    const ptvLogs = lines
      .map((line) => JSON.parse(line))
      .filter((line) => line.runId === ptvRun.id);
    assert.equal(ptvLogs.length, 1);
    assert.deepEqual(ptvLogs[0].ptv, ptv);
    assert.doesNotMatch(
      JSON.stringify({
        result: ptvFailed.result,
        health: ptvHealth,
        logs: ptvLogs,
      }),
      /provider\.example|private-provider|private@|token=|ptv-secret|payload|contentId|"url"/,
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
    "PASS structured job failure persistence, nested PTV causes, preserved progress, lease logs and latest-run health",
  );
}
