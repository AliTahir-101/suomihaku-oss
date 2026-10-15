import type { PrismaClient } from "@prisma/client";
import { heartbeatStale } from "./refresh-wake";
import { deliverEmail } from "./enginemailer";
export const heartbeatKey = "refresh-runner";
export async function refreshHealth(db: PrismaClient) {
  const heartbeat = await db.appMetadata.findUnique({
    where: { key: heartbeatKey },
  });
  const failures = await db.$queryRaw<
    Array<{
      jobKey: string;
      id: string;
      errorCode: string | null;
      finishedAt: Date | null;
    }>
  >`
    SELECT r."jobKey",r.id,r."errorCode",r."finishedAt" FROM "JobSchedule" s
    JOIN LATERAL (SELECT * FROM "JobRun" j WHERE j."jobKey"=s.key
      ORDER BY j."createdAt" DESC,j.id DESC LIMIT 1) r ON true
    WHERE r.status='failed' ORDER BY r."jobKey" LIMIT 20`;
  return {
    lastTick: heartbeat?.updatedAt ?? null,
    runnerStale: heartbeatStale(heartbeat),
    failures,
  };
}
/** One bounded, durable alert attempt per UTC day, shared across runner instances.
 * Ambiguous mail timeouts are not retried blindly (the provider may have sent it).
 * Delivery failure remains visible in admin and structured logs. */
export async function reportRefreshFailures(
  db: PrismaClient,
  options: {
    recipient?: string;
    key?: string;
    send?: typeof deliverEmail;
  },
) {
  const health = await refreshHealth(db);
  if (!health.failures.length || !options.recipient || !options.key) return;
  if (options.recipient !== "contributor@example.test")
    throw Error("Unapproved alert recipient");
  const day = new Date().toISOString().slice(0, 10);
  const key = "refresh-alert:" + day;
  const claimed =
    await db.$executeRaw`INSERT INTO "AppMetadata" (key,value,"updatedAt")
    VALUES (${key},'attempting',NOW()) ON CONFLICT (key) DO NOTHING`;
  if (!claimed) return;
  const jobs = health.failures
    .map((f) => f.jobKey)
    .filter((k) => /^[a-z0-9-]+$/.test(k));
  try {
    await (options.send ?? deliverEmail)({
      key: options.key,
      sender: "noreply@suomihaku.fi",
      to: options.recipient,
      subject: "Suomihaku data refresh needs attention",
      campaign: "Suomihaku data alerts",
      html: `<h1>A data refresh needs attention</h1><p>The last verified public data remains available.</p><p>Jobs: ${jobs.join(", ")}</p><p><a href="https://suomihaku.fi/en/admin">Review refresh history</a></p><p>No further refresh alert will be attempted today. Source details and errors remain in your admin dashboard.</p>`,
    });
    await db.appMetadata.update({ where: { key }, data: { value: "sent" } });
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "refresh-alert-error",
        name: error instanceof Error ? error.name : "unknown",
      }),
    );
    await db.appMetadata.update({
      where: { key },
      data: { value: "delivery-failed" },
    });
    console.error(JSON.stringify({ event: "refresh-alert-delivery-failed" }));
  }
}
