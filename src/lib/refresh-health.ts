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
/** One bounded, durable alert attempt per Helsinki day, shared across runner instances.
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
  if (
    (!healthUnavailable &&
      !health.failures.length &&
      !health.stale.length &&
      !permissions?.missing.length &&
      !permissions?.failed) ||
    !options.recipient ||
    !options.key
  )
    return;
  if (options.recipient !== "contributor@example.test")
    throw Error("Unapproved alert recipient");
  const day = helsinkiDay(now);
  const key = "refresh-alert:" + day;
  const claimed =
    await db.$executeRaw`INSERT INTO "AppMetadata" (key,value,"updatedAt")
    VALUES (${key},'attempting',NOW()) ON CONFLICT (key) DO NOTHING`;
  if (!claimed) return;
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
  try {
    await (options.send ?? deliverEmail)({
      key: options.key,
      sender: "noreply@suomihaku.fi",
      to: options.recipient,
      subject: "Suomihaku data refresh needs attention",
      campaign: "Suomihaku data alerts",
      html: `<h1>A data refresh needs attention</h1><p>The last verified public data remains available.</p><ul>${jobs.join("")}</ul><p><a href="https://suomihaku.fi/en/admin">Review refresh history</a></p><p>No further refresh alert will be attempted today. Source details and errors remain in your admin dashboard.</p>`,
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
