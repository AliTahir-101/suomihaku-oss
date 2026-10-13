// Isolated hosted rehearsal only: never use this entrypoint for production.
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import worker from "../../src/workers/refresh";
import fullLanguage from "./full-language";
import { shouldSkipIdle } from "../../src/lib/refresh-wake";
export default {
  fetch() {
    return new Response("Not found", { status: 404 });
  },
  async scheduled(event, env) {
    const deadline = Date.parse(process.env.REFRESH_REHEARSAL_END ?? "");
    if (!Number.isFinite(deadline) || Date.now() > deadline) return;
    if (await env.REFRESH_WAKE.get("hosted-rehearsal-attempted")) return;
    const startedAt = Date.now();
    const db = new PrismaClient({
      adapter: new PrismaPg({
        connectionString: env.REFRESH_DB.connectionString,
        max: 2,
      }),
    });
    try {
      const target = await db.$queryRaw<
        Array<{ name: string }>
      >`SELECT current_database() AS name`;
      if (target[0]?.name !== "suomihaku_test_a14c0000000000000000000000000001")
        throw Error("REHEARSAL_TARGET");
      const claimed =
        await db.$executeRaw`INSERT INTO "AppMetadata" (key,value,"updatedAt") VALUES ('hosted-rehearsal-claim','claimed',NOW()) ON CONFLICT (key) DO NOTHING`;
      if (!claimed) return;
      await env.REFRESH_WAKE.put("hosted-rehearsal-attempted", "true", {
        expirationTtl: 3600,
      });
      let denied = false;
      try {
        await db.$queryRaw`SELECT id FROM "User" LIMIT 1`;
      } catch {
        denied = true;
      }
      if (!denied) throw Error("REHEARSAL_ROLE_TOO_BROAD");
      await worker.scheduled(event, env);
      const job = await db.jobRun.findUniqueOrThrow({
        where: { id: "hosted-refresh-test" },
      });
      if (job.status !== "succeeded") throw Error("REHEARSAL_JOB_FAILED");
      if (!(await shouldSkipIdle(env.REFRESH_WAKE)))
        throw Error("REHEARSAL_IDLE_FAILED");
      const before = await db.appMetadata.findUniqueOrThrow({
        where: { key: "refresh-runner" },
      });
      await worker.scheduled(event, env);
      const after = await db.appMetadata.findUniqueOrThrow({
        where: { key: "refresh-runner" },
      });
      if (before.updatedAt.getTime() !== after.updatedAt.getTime())
        throw Error("REHEARSAL_SKIP_FAILED");
      await fullLanguage.scheduled(event, env);
      const value = JSON.stringify({
        status: "passed",
        elapsedMs: Date.now() - startedAt,
        completedAt: new Date().toISOString(),
        checks: [
          "restricted-role",
          "scheduled-job",
          "idle-skip",
          "313326-row-import",
          "repeat-no-op",
          "interruption-preserves-publication",
        ],
      });
      await db.appMetadata.upsert({
        where: { key: "hosted-refresh-rehearsal" },
        create: { key: "hosted-refresh-rehearsal", value },
        update: { value },
      });
      console.log(value);
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "hosted-refresh-rehearsal-failed",
          elapsedMs: Date.now() - startedAt,
        }),
      );
      throw error;
    } finally {
      await db.$disconnect();
    }
  },
} satisfies ExportedHandler<RefreshEnv>;
