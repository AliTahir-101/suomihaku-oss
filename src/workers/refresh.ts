import { checkRefreshPermissions } from "../lib/refresh-permissions";
import { refreshDiagnostics } from "../lib/refresh-diagnostics";
import { maintainJobHistory } from "../lib/job-history";
import { maintainPrivacyRetention } from "../lib/privacy-retention";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { runJobTick } from "../lib/jobs";
import { reportRefreshFailures, heartbeatKey } from "../lib/refresh-health";
import { idleUntil, shouldSkipIdle, saveIdleHint } from "../lib/refresh-wake";
export default {
  // No publicly callable import or database administration endpoint.
  fetch() {
    return new Response("Not found", { status: 404 });
  },
  async scheduled(_event, env) {
    if (env.REFRESH_ENABLED !== "true") return;
    if (await shouldSkipIdle(env.REFRESH_WAKE)) {
      console.log(JSON.stringify({ event: "refresh-idle-skip" }));
      return;
    }
    const db = new PrismaClient({
      adapter: new PrismaPg({
        connectionString: env.REFRESH_DB.connectionString,
        max: 2,
        connectionTimeoutMillis: 5000,
        statement_timeout: 60000,
      }),
    });
    try {
      const permissions = await checkRefreshPermissions(db);
      await maintainPrivacyRetention(db);
      let processed = false;
      let tickFailed = false;
      let tickError: unknown;
      try {
        processed = await runJobTick(db);
        if (env.REFRESH_HISTORY_ENABLED === "true")
          await maintainJobHistory(db);
      } catch (error) {
        console.error(
          JSON.stringify({
            event: "refresh-tick-work-failed",
            ...refreshDiagnostics(error),
          }),
        );
        tickFailed = true;
        tickError = error;
      }
      await reportRefreshFailures(db, {
        permissions,
        recipient: env.REFRESH_ALERT_EMAIL,
        key: process.env.ENGINEMAILER_API_KEY,
      });
      if (tickFailed) throw tickError;
      const hint = await idleUntil(db);
      // Never manufacture a successful heartbeat if another runner owns the lease.
      if (hint.nextCheckAt > hint.checkedAt) {
        await db.appMetadata.updateMany({
          where: {
            key: heartbeatKey,
            updatedAt: { gte: new Date(hint.checkedAt - 60_000) },
          },
          data: { value: JSON.stringify(hint) },
        });
      }
      await saveIdleHint(env.REFRESH_WAKE, hint);
      console.log(
        JSON.stringify({
          event: "refresh-tick",
          processed,
          nextCheckAt: hint.nextCheckAt,
        }),
      );
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "refresh-tick-failed",
          ...refreshDiagnostics(error),
        }),
      );
      // The platform may log rejected scheduled handlers. Never hand it the
      // original provider/adapter exception after emitting safe diagnostics.
      throw Error("REFRESH_TICK_FAILED");
    } finally {
      try {
        await db.$disconnect();
      } catch (error) {
        console.error(
          JSON.stringify({
            event: "refresh-disconnect-failed",
            ...refreshDiagnostics(error),
          }),
        );
        throw Error("REFRESH_DISCONNECT_FAILED");
      }
    }
  },
} satisfies ExportedHandler<RefreshEnv>;
