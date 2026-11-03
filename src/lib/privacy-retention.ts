import { Prisma, type PrismaClient } from "@prisma/client";

export const retentionKey = "privacy-retention-maintenance";
export const retentionBatchSize = 100;

// Identifiers and predicates are fixed application code, never request input.
export const retentionTargets = [
  {
    name: "sessions",
    table: Prisma.sql`"Session"`,
    id: Prisma.sql`id`,
    cutoff: Prisma.sql`expires < NOW()`,
    order: Prisma.sql`expires,id`,
  },
  {
    name: "verificationTokens",
    table: Prisma.sql`"VerificationToken"`,
    id: Prisma.sql`token`,
    cutoff: Prisma.sql`expires < NOW()`,
    order: Prisma.sql`expires,token`,
  },
  // auth-rate stores the window END, including the 24-hour global window.
  {
    name: "rateBuckets",
    table: Prisma.sql`"RateBucket"`,
    id: Prisma.sql`key`,
    cutoff: Prisma.sql`expires < NOW() - INTERVAL '24 hours'`,
    order: Prisma.sql`expires,key`,
  },
  {
    name: "auditEvents",
    table: Prisma.sql`"AuditEvent"`,
    id: Prisma.sql`id`,
    cutoff: Prisma.sql`"createdAt" < NOW() - INTERVAL '12 months'`,
    order: Prisma.sql`"createdAt",id`,
  },
] as const;

export async function cleanupPrivacyRecords(db: PrismaClient) {
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET LOCAL statement_timeout = '5s'`;
      const reports = [];
      for (const target of retentionTargets) {
        const [report] = await tx.$queryRaw<
          Array<{ deleted: number; pending: boolean }>
        >(Prisma.sql`
        WITH candidates AS MATERIALIZED (
          SELECT ${target.id} FROM ${target.table} WHERE ${target.cutoff}
          ORDER BY ${target.order} LIMIT ${retentionBatchSize + 1}
          FOR UPDATE SKIP LOCKED
        ), removed AS (
          DELETE FROM ${target.table} WHERE ${target.id} IN (
            SELECT ${target.id} FROM candidates LIMIT ${retentionBatchSize}
          ) AND ${target.cutoff} RETURNING 1
        )
        SELECT (SELECT count(*)::int FROM removed) AS deleted,
          EXISTS(SELECT 1 FROM candidates OFFSET ${retentionBatchSize}) AS pending`);
        reports.push({ table: target.name, ...report });
      }
      return reports;
    },
    { timeout: 10000 },
  );
}

/** Durable, atomic rolling 24-hour gate, including failed attempts.
 * All failures (including claiming/reporting) stay isolated from refresh work. */
export async function maintainPrivacyRetention(db: PrismaClient) {
  try {
    const claimed = await db.$executeRaw`
      INSERT INTO "AppMetadata" (key,value,"updatedAt")
      VALUES (${retentionKey},'attempting',NOW())
      ON CONFLICT (key) DO UPDATE SET value='attempting',"updatedAt"=NOW()
      WHERE "AppMetadata"."updatedAt" <= NOW() - INTERVAL '24 hours'`;
    if (!claimed) return { skipped: true };
    try {
      const reports = await cleanupPrivacyRecords(db);
      // Keep the attempt timestamp unchanged so completion does not move the gate.
      await db.$executeRaw`UPDATE "AppMetadata" SET value=${JSON.stringify({ status: "succeeded", reports })} WHERE key=${retentionKey}`;
      console.log(JSON.stringify({ event: "privacy-retention", reports }));
      return { skipped: false, reports };
    } catch {
      await db.$executeRaw`UPDATE "AppMetadata" SET value='{"status":"failed"}' WHERE key=${retentionKey}`;
      throw Error("RETENTION_FAILED");
    }
  } catch {
    console.error(JSON.stringify({ event: "privacy-retention-failed" }));
    return { skipped: false, failed: true };
  }
}
