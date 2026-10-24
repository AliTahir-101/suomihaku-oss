import { ingestionJob } from "./brain/ingestion/policy";
import { safetyScopes, safetyJob } from "./statistics/safety";
import {
  weatherHistoryJob,
  refreshWeatherHistory,
} from "./weather/history-refresh";
import { historyRefreshPlan } from "./weather/history-policy";
import { economyScopes, economyJob } from "./statistics/economy";
import { nextScheduledRun } from "./job-schedule";
import {
  originScopes,
  originJob,
  originYears,
  type OriginScope,
} from "./statistics/origins";
import { nationalJob } from "./ptv/national-contract";
import { importNationalPtv } from "./ptv/national-import";
import { ptvJob } from "./ptv/contract";
import { importPtv } from "./ptv/import";
import { languageJob } from "./statistics/languages";
import type { PrismaClient } from "@prisma/client";
import { demographicJobs } from "./statistics/indicators";
import { randomUUID } from "node:crypto";
import population from "../../tests/fixtures/statfin/population-2020-2025.json";
import {
  importJob,
  municipalityJob,
  type SourceMode,
} from "./statistics/catalogue";
import { importPopulation } from "./statistics/import";
import { decode } from "./statistics/jsonstat";
export const populationJob = "statfin-population-validate";
export const jobKeys = [
  ingestionJob,
  weatherHistoryJob,
  ...economyScopes.map(economyJob),
  ...safetyScopes.map(safetyJob),
  populationJob,
  importJob,
  municipalityJob,
  demographicJobs.age,
  demographicJobs.language,
  languageJob,
  ptvJob,
  nationalJob,
  ...originScopes.map(originJob),
];
function checkJob(key: string) {
  if (!jobKeys.includes(key)) throw new Error("Unknown job");
}
export async function queueJob(
  db: PrismaClient,
  actorId: string,
  scheduled = false,
  jobKey = populationJob,
  mode?: SourceMode,
) {
  checkJob(jobKey);
  if (mode !== undefined && mode !== "fixture" && mode !== "live")
    throw new Error("Invalid mode");
  return db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<
      Array<{
        key: string;
        enabled: boolean;
        nextRunAt: Date;
        intervalHours: number;
        sourceMode: string;
      }>
    >`SELECT * FROM "JobSchedule" WHERE "key"=${jobKey} FOR UPDATE`;
    const schedule = rows[0];
    if (!schedule) throw new Error("Unknown job");
    if (scheduled && (!schedule.enabled || schedule.nextRunAt > new Date()))
      return null;
    const active = await tx.jobRun.findFirst({
      where: { jobKey, status: { in: ["queued", "running"] } },
    });

    const sourceMode =
      jobKey === populationJob ? "fixture" : (mode ?? schedule.sourceMode);
    if (
      (jobKey === weatherHistoryJob ||
        safetyScopes.some((s) => safetyJob(s) === jobKey)) &&
      sourceMode !== "live"
    )
      throw new Error("Weather history requires live mode");
    if (active) {
      if (!scheduled && active.sourceMode !== sourceMode)
        throw new Error("Active job has a different source mode");
      return active.id;
    }
    const run = await tx.jobRun.create({
      data: { jobKey, requestedBy: actorId, sourceMode },
    });
    if (scheduled)
      await tx.jobSchedule.update({
        where: { key: jobKey },
        data: {
          nextRunAt:
            jobKey === weatherHistoryJob
              ? new Date(historyRefreshPlan(Date.now()).nextRun)
              : nextScheduledRun(schedule.nextRunAt, schedule.intervalHours),
        },
      });
    await tx.auditEvent.create({
      data: {
        actorId,
        action: "job.queued",
        target: run.id,
        detail: { jobKey, scheduled, sourceMode },
      },
    });
    return run.id;
  });
}
export async function configureJob(
  db: PrismaClient,
  actorId: string,
  input: {
    enabled: boolean;
    intervalHours: number;
    revision: number;
    sourceMode?: SourceMode;
  },
  jobKey = populationJob,
) {
  checkJob(jobKey);
  if (
    (jobKey === weatherHistoryJob &&
      (input.intervalHours !== 24 ||
        (input.sourceMode !== undefined && input.sourceMode !== "live"))) ||
    typeof input.enabled !== "boolean" ||
    ![24, 168, 720].includes(input.intervalHours) ||
    !Number.isInteger(input.revision) ||
    (input.sourceMode !== undefined &&
      !["fixture", "live"].includes(input.sourceMode))
  )
    throw new Error("Invalid schedule");
  return db.$transaction(async (tx) => {
    const result = await tx.jobSchedule.updateMany({
      where: { key: jobKey, revision: input.revision },
      data: {
        enabled: input.enabled,
        intervalHours: input.intervalHours,
        sourceMode:
          jobKey === populationJob
            ? "fixture"
            : jobKey === weatherHistoryJob
              ? "live"
              : (input.sourceMode ?? "fixture"),
        nextRunAt:
          jobKey === weatherHistoryJob
            ? new Date(historyRefreshPlan(Date.now()).nextRun)
            : new Date(Date.now() + input.intervalHours * 3600000),
        revision: { increment: 1 },
      },
    });
    if (result.count !== 1) throw new Error("Schedule changed; reload");
    await tx.auditEvent.create({
      data: {
        actorId,
        action: "job.schedule_changed",
        target: jobKey,
        detail: { ...input },
      },
    });
  });
}
export function validatePopulationFixture() {
  const result = decode(population, [
    "2020",
    "2021",
    "2022",
    "2023",
    "2024",
    "2025",
  ]);
  return {
    kind: "fixture-validation",
    cells: result.rows.length,
    latestPeriod: "2025",
    published: false,
  };
}
/** Serialize ticks across local and hosted runners. Provider leases and publication
 * fences remain independent safeguards; this lease is never a publication grant. */
export async function runJobTick(db: PrismaClient) {
  const token = randomUUID();
  const owned = await db.$queryRaw<Array<{ key: string }>>`
    INSERT INTO "ProviderLease" ("key","token","expiresAt","nextCallAt")
    VALUES ('job-runner',${token},NOW()+INTERVAL '4 minutes',NOW())
    ON CONFLICT ("key") DO UPDATE SET "token"=EXCLUDED."token","expiresAt"=EXCLUDED."expiresAt"
    WHERE "ProviderLease"."expiresAt"<=NOW() OR "ProviderLease"."token" IS NULL RETURNING "key"`;
  if (!owned.length) return false;
  const startedAt = new Date();
  try {
    const processed = await runClaimedTick(db);
    await db.appMetadata.upsert({
      where: { key: "refresh-runner" },
      create: {
        key: "refresh-runner",
        value: JSON.stringify({ startedAt, processed }),
      },
      update: { value: JSON.stringify({ startedAt, processed }) },
    });
    return processed;
  } finally {
    await db.providerLease.updateMany({
      where: { key: "job-runner", token },
      data: { token: null, expiresAt: new Date() },
    });
  }
}
async function runClaimedTick(db: PrismaClient) {
  await db.jobRun.updateMany({
    where: { status: "running", leaseUntil: { lt: new Date() } },
    data: {
      status: "failed",
      errorCode: "LEASE_EXPIRED",
      finishedAt: new Date(),
      claimToken: null,
    },
  });
  for (const key of jobKeys) await queueJob(db, "scheduler", true, key);
  const claim = randomUUID();
  const rows = await db.$queryRaw<
    Array<{ id: string; jobKey: string; sourceMode: SourceMode }>
  >`
    UPDATE "JobRun" SET "status"='running',"startedAt"=NOW(),"leaseUntil"=NOW()+INTERVAL '3 minutes',"claimToken"=${claim}
    WHERE "id"=(SELECT "id" FROM "JobRun" WHERE "status"='queued' AND "jobKey" IN (${ingestionJob},${safetyJob("crime")},${safetyJob("road-accidents")},${weatherHistoryJob},${economyJob("employment")},${economyJob("rents")},${economyJob("rent-distribution")},${populationJob},${importJob},${municipalityJob},${demographicJobs.age},${demographicJobs.language},${languageJob},${ptvJob},${nationalJob},${originJob("arrivals")},${originJob("birth-regions")},${originJob("birth-municipalities")})
    ORDER BY COALESCE("startedAt","createdAt"),"id" FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING "id","jobKey","sourceMode"`;
  const run = rows[0];
  if (!run) return false;
  try {
    if (
      run.jobKey === weatherHistoryJob &&
      ((process.env.APP_ENV !== "local" &&
        process.env.WEATHER_HISTORY_ENABLED !== "true") ||
        run.sourceMode !== "live")
    )
      throw Error("WEATHER_LOCAL_LIVE_ONLY");
    if (
      run.jobKey === ingestionJob &&
      (process.env.APP_ENV !== "local" || run.sourceMode !== "live")
    )
      throw Error("INGEST_LOCAL_ONLY");
    const result =
      run.jobKey === ingestionJob
        ? await (await import("./brain/ingestion/runner")).runIngestionTick(db)
        : run.jobKey === weatherHistoryJob
          ? await refreshWeatherHistory(db, { job: { id: run.id, claim } })
          : run.jobKey.startsWith("statfin-origins-")
            ? await runOriginJob(db, run, claim)
            : run.jobKey === populationJob
              ? validatePopulationFixture()
              : run.jobKey === nationalJob
                ? await importNationalPtv(db, {
                    mode: run.sourceMode,
                    job: { id: run.id, claim },
                  })
                : run.jobKey === ptvJob
                  ? await importPtv(db, {
                      mode: run.sourceMode,
                      job: { id: run.id, claim },
                    })
                  : await importPopulation(db, {
                      mode: run.sourceMode,
                      scope:
                        safetyScopes.find(
                          (scope) => safetyJob(scope) === run.jobKey,
                        ) ??
                        economyScopes.find(
                          (scope) => economyJob(scope) === run.jobKey,
                        ) ??
                        (run.jobKey === languageJob
                          ? "languages"
                          : run.jobKey === demographicJobs.age
                            ? "age"
                            : run.jobKey === demographicJobs.language
                              ? "language"
                              : run.jobKey === municipalityJob
                                ? "municipalities"
                                : "national"),
                      job: { id: run.id, claim },
                    });
    await db.jobRun.updateMany({
      where: {
        id: run.id,
        status: "running",
        claimToken: claim,
        leaseUntil: { gt: new Date() },
      },
      data: {
        status: "pending" in result && result.pending ? "queued" : "succeeded",
        result,
        finishedAt: "pending" in result && result.pending ? null : new Date(),
        leaseUntil: null,
        claimToken: null,
      },
    });
  } catch (error) {
    await db.jobRun.updateMany({
      where: { id: run.id, status: "running", claimToken: claim },
      data: {
        status: "failed",
        errorCode:
          run.jobKey === populationJob
            ? "VALIDATION_FAILED"
            : error instanceof Error && /^[A-Z_]{3,40}$/.test(error.message)
              ? error.message
              : "IMPORT_FAILED",
        finishedAt: new Date(),
        leaseUntil: null,
        claimToken: null,
      },
    });
  }
  return true;
}

async function runOriginJob(
  db: PrismaClient,
  run: { id: string; jobKey: string; sourceMode: SourceMode },
  claim: string,
) {
  const scope = run.jobKey.slice("statfin-origins-".length) as OriginScope;
  if (!originScopes.includes(scope)) throw Error("Unknown job");
  const existing = await db.jobRun.findUniqueOrThrow({ where: { id: run.id } });
  const progress = existing.result as { nextYear?: number } | null;
  const index = progress?.nextYear ?? 0;
  if (!Number.isInteger(index) || index < 0 || index >= originYears.length)
    throw Error("PERIOD_POLICY");
  const result = await importPopulation(db, {
    scope,
    year: originYears[index],
    mode: run.sourceMode,
    job: { id: run.id, claim },
  });
  return {
    ...result,
    scope,
    year: originYears[index],
    nextYear: index + 1,
    pending: index + 1 < originYears.length,
  };
}
