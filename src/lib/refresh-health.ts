import {
  helsinkiDay,
  safePermissionReport,
  type PermissionReport,
} from "./refresh-permissions";
import type { PrismaClient } from "@prisma/client";
import { heartbeatStale } from "./refresh-wake";
import { deliverEmail } from "./enginemailer";
import { refreshDiagnostics } from "./refresh-diagnostics";
export const heartbeatKey = "refresh-runner";
export type StaleJob = { jobKey: string; lastSuccess: Date | null };
export function jobIsStale(
  jobKey: string,
  intervalHours: number,
  lastSuccess: Date | null,
  now = Date.now(),
) {
  return (
    !lastSuccess ||
    now - lastSuccess.getTime() >=
      (jobKey === "fmi-weather-history" ? 48 : 2 * intervalHours) * 3600000
  );
}
export async function refreshHealth(db: PrismaClient, now = new Date()) {
  const heartbeat = await db.appMetadata.findUnique({
    where: { key: heartbeatKey },
  });
  const failures = await db.$queryRaw<
    Array<{
      jobKey: string;
      id: string;
      errorCode: string | null;
      finishedAt: Date | null;
      failure: unknown;
    }>
  >`
    SELECT r."jobKey",r.id,r."errorCode",r."finishedAt",r.failure FROM "JobSchedule" s
    JOIN LATERAL (SELECT j."jobKey",j.id,j.status,j."errorCode",j."finishedAt",
      j.result->'failure' AS failure FROM "JobRun" j WHERE j."jobKey"=s.key
      ORDER BY j."createdAt" DESC,j.id DESC LIMIT 1) r ON true
    WHERE r.status='failed' ORDER BY r."jobKey" LIMIT 20`;
  const stale = await db.$queryRaw<StaleJob[]>`
    SELECT s.key AS "jobKey",r."finishedAt" AS "lastSuccess" FROM "JobSchedule" s
    LEFT JOIN LATERAL (SELECT j."finishedAt" FROM "JobRun" j
      WHERE j."jobKey"=s.key AND j."sourceMode"=s."sourceMode" AND j.status='succeeded'
        AND j."finishedAt" IS NOT NULL
      ORDER BY j."finishedAt" DESC,j.id DESC LIMIT 1) r ON true
    WHERE s.enabled AND (r."finishedAt" IS NULL OR r."finishedAt" <= ${now}::timestamptz -
      (CASE WHEN s.key='fmi-weather-history' THEN 48 ELSE 2*s."intervalHours" END) * INTERVAL '1 hour')
    ORDER BY s.key LIMIT 20`;
  return {
    stale,
    lastTick: heartbeat?.updatedAt ?? null,
    runnerStale: heartbeatStale(heartbeat),
    failures,
  };
}
const helsinkiTimestamp = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Helsinki",
    dateStyle: "medium",
    timeStyle: "long",
  }).format(date) + " (Europe/Helsinki)";
export type PtvImportStatus = {
  enabled: boolean | null;
  sourceMode: string | null;
  nextRunAt: Date | null;
  latestStatus: string | null;
  latestError: string | null;
  latestFinishedAt: Date | null;
  lastSuccessAt: Date | null;
  lastPublishedAt: Date | null;
};
/** One bounded row describing the national PTV import: schedule state, the latest
 * run, its last success and the catalogue's last publication. Every lookup is
 * capped at a single row so the daily health read cannot scan unbounded history. */
export async function ptvImportStatus(
  db: PrismaClient,
): Promise<PtvImportStatus | null> {
  const rows = await db.$queryRaw<PtvImportStatus[]>`
    SELECT s.enabled, s."sourceMode", s."nextRunAt",
      latest.status AS "latestStatus", latest."errorCode" AS "latestError",
      latest."finishedAt" AS "latestFinishedAt",
      ok."finishedAt" AS "lastSuccessAt", pub."publishedAt" AS "lastPublishedAt"
    FROM (SELECT 'ptv-finland-import'::text AS key) k
    LEFT JOIN "JobSchedule" s ON s.key=k.key
    LEFT JOIN LATERAL (SELECT j.status,j."errorCode",j."finishedAt" FROM "JobRun" j
      WHERE j."jobKey"=k.key ORDER BY j."createdAt" DESC,j.id DESC LIMIT 1) latest ON true
    LEFT JOIN LATERAL (SELECT j."finishedAt" FROM "JobRun" j
      WHERE j."jobKey"=k.key AND j.status='succeeded' AND j."finishedAt" IS NOT NULL
      ORDER BY j."finishedAt" DESC,j.id DESC LIMIT 1) ok ON true
    LEFT JOIN LATERAL (SELECT b."publishedAt" FROM "PtvBuild" b
      WHERE b."catalogueKey"='finland-v1-'||COALESCE(s."sourceMode",'live')
        AND b.status='published' AND b."publishedAt" IS NOT NULL
      ORDER BY b."publishedAt" DESC LIMIT 1) pub ON true
    LIMIT 1`;
  return rows[0] ?? null;
}
/** An honest, single-line PTV import summary for the daily email. It never hides
 * a disabled schedule, a missing schedule or a stale run behind an "OK" subject. */
export function ptvStatusLine(
  status: PtvImportStatus | null,
  unavailable = false,
): string {
  const label = "PTV Finland import";
  if (unavailable)
    return `<li>${label}: status could not be read; review Worker diagnostics.</li>`;
  if (!status || status.enabled === null)
    return `<li>${label}: no schedule configured.</li>`;
  const lastSuccess = status.lastSuccessAt
    ? `last success ${helsinkiTimestamp(status.lastSuccessAt)}`
    : "no successful run yet";
  if (!status.enabled) return `<li>${label}: disabled; ${lastSuccess}.</li>`;
  if (status.latestStatus === "failed") {
    const code =
      status.latestError && /^[A-Z_]{3,40}$/.test(status.latestError)
        ? status.latestError
        : "IMPORT_FAILED";
    const time = status.latestFinishedAt
      ? helsinkiTimestamp(status.latestFinishedAt)
      : "time unavailable";
    return `<li>${label}: last run failed (${code}) — ${time}; ${lastSuccess}.</li>`;
  }
  if (status.latestStatus === "running" || status.latestStatus === "queued")
    return `<li>${label}: ${status.latestStatus}; ${lastSuccess}.</li>`;
  if (status.latestStatus === "succeeded" || status.lastSuccessAt) {
    const published = status.lastPublishedAt
      ? `published ${helsinkiTimestamp(status.lastPublishedAt)}`
      : "no new publication";
    const time = status.lastSuccessAt
      ? helsinkiTimestamp(status.lastSuccessAt)
      : "time unavailable";
    return `<li>${label}: succeeded ${time}; ${published}.</li>`;
  }
  return `<li>${label}: no runs recorded yet.</li>`;
}
/** One bounded, durable email per Helsinki day, shared across runner instances.
 * Ambiguous mail timeouts are not retried blindly (the provider may have sent it).
 * Delivery failure remains visible in admin and structured logs. */
export async function reportRefreshFailures(
  db: PrismaClient,
  options: {
    recipient?: string;
    key?: string;
    send?: typeof deliverEmail;
    permissions?: PermissionReport;
    now?: Date;
  },
) {
  const now = options.now ?? new Date();
  // A missing JobRun/JobSchedule must not hide an already-known grant finding.
  let health: Pick<
    Awaited<ReturnType<typeof refreshHealth>>,
    "failures" | "stale"
  >;
  let healthUnavailable = false;
  try {
    health = await refreshHealth(db, now);
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "refresh-health-read-failed",
        ...refreshDiagnostics(error),
      }),
    );
    health = { failures: [], stale: [] };
    healthUnavailable = true;
  }
  const permissions = options.permissions
    ? safePermissionReport(
        JSON.stringify(options.permissions),
        helsinkiDay(now),
      )
    : null;
  // A daily email is sent even when everything is healthy, so operators get a
  // positive all-clear. It still needs a recipient and a mail key to send.
  if (!options.recipient || !options.key) return;
  if (options.recipient !== "contributor@example.test")
    throw Error("Unapproved alert recipient");
  const problems =
    healthUnavailable ||
    health.failures.length > 0 ||
    health.stale.length > 0 ||
    (permissions?.missing.length ?? 0) > 0 ||
    Boolean(permissions?.failed);
  const day = helsinkiDay(now);
  // Problem alerts and the healthy all-clear use separate daily keys, so a
  // healthy tick after midnight can no longer take the lock and suppress a
  // later failure alert. A problem alert may still send after an all-clear;
  // an all-clear never follows a problem alert the same day, so the problem
  // email's "no further email today" stays honest.
  const alertKey = "refresh-alert:" + day;
  const okKey = "refresh-ok:" + day;
  const key = problems ? alertKey : okKey;
  if (
    !problems &&
    (await db.appMetadata.findUnique({ where: { key: alertKey } }))
  )
    return;
  const claimed =
    await db.$executeRaw`INSERT INTO "AppMetadata" (key,value,"updatedAt")
    VALUES (${key},'attempting',NOW()) ON CONFLICT (key) DO NOTHING`;
  if (!claimed) return;
  // Read PTV status only after winning the daily claim, so a healthy tick adds
  // no unbounded reads. A failed read never blocks the rest of the report.
  let ptv: PtvImportStatus | null = null;
  let ptvUnavailable = healthUnavailable;
  if (!healthUnavailable)
    try {
      ptv = await ptvImportStatus(db);
    } catch (error) {
      ptvUnavailable = true;
      console.error(
        JSON.stringify({
          event: "refresh-ptv-status-read-failed",
          ...refreshDiagnostics(error),
        }),
      );
    }
  const jobs = health.failures
    .filter((f) => /^[a-z0-9-]{1,80}$/.test(f.jobKey))
    .map((f) => {
      const safe = refreshDiagnostics(f.failure);
      const code =
        f.errorCode && /^[A-Z_]{3,40}$/.test(f.errorCode)
          ? f.errorCode
          : "IMPORT_FAILED";
      const detail = [
        safe.prismaCode,
        safe.sqlState,
        safe.table ?? safe.model,
        safe.detail,
      ]
        .filter(Boolean)
        .join("; ");
      const time = f.finishedAt
        ? new Intl.DateTimeFormat("en-GB", {
            timeZone: "Europe/Helsinki",
            dateStyle: "medium",
            timeStyle: "long",
          }).format(f.finishedAt)
        : "Time unavailable";
      return `<li>${f.jobKey}: ${code}${detail ? ` (${detail})` : ""} — ${time} (Europe/Helsinki)</li>`;
    });
  for (const stale of health.stale) {
    if (!/^[a-z0-9-]{1,80}$/.test(stale.jobKey)) continue;
    const time = stale.lastSuccess
      ? new Intl.DateTimeFormat("en-GB", {
          timeZone: "Europe/Helsinki",
          dateStyle: "medium",
          timeStyle: "long",
        }).format(stale.lastSuccess)
      : "never succeeded";
    jobs.push(
      `<li>${stale.jobKey}: stale; last success: ${time} (Europe/Helsinki)</li>`,
    );
  }
  for (const missing of permissions?.missing ?? [])
    jobs.push(
      `<li>Missing database privilege: ${missing.table}: ${missing.privilege}</li>`,
    );
  if (permissions?.failed)
    jobs.push(
      "<li>Daily database permission self-check could not complete; review Worker diagnostics.</li>",
    );
  if (healthUnavailable)
    jobs.push(
      "<li>Refresh job health could not be read; review Worker diagnostics.</li>",
    );
  const ptvLine = ptvStatusLine(ptv, ptvUnavailable);
  const subject = problems
    ? "Suomihaku data refresh needs attention"
    : "Suomihaku daily data refresh: OK";
  const html = problems
    ? `<h1>A data refresh needs attention</h1><p>The last verified public data remains available.</p><ul>${jobs.join("")}${ptvLine}</ul><p><a href="https://suomihaku.fi/en/admin">Review refresh history</a></p><p>No further refresh email will be sent today. Source details and errors remain in your admin dashboard.</p>`
    : `<h1>All data refreshes are healthy</h1><p>Every scheduled public data refresh is up to date.</p><ul>${ptvLine}</ul><p><a href="https://suomihaku.fi/en/admin">Review refresh history</a></p><p>No further all-clear email will be sent today. If a refresh fails later today, you will still receive a problem alert.</p>`;
  try {
    await (options.send ?? deliverEmail)({
      key: options.key,
      sender: "noreply@suomihaku.fi",
      to: options.recipient,
      subject,
      campaign: "Suomihaku data alerts",
      html,
    });
    await db.appMetadata.update({ where: { key }, data: { value: "sent" } });
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "refresh-alert-error",
        ...refreshDiagnostics(error),
      }),
    );
    await db.appMetadata.update({
      where: { key },
      data: { value: "delivery-failed" },
    });
    console.error(JSON.stringify({ event: "refresh-alert-delivery-failed" }));
  }
}
