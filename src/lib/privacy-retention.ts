import { Prisma, type PrismaClient } from "@prisma/client";
import { refreshDiagnostics } from "./refresh-diagnostics";

export const retentionKey = "privacy-retention-maintenance";
export const retentionBatchSize = 100;

// Identifiers and predicates are fixed application code, never request input.
export const retentionTargets = [
  {
    name: "sessions",
    table: Prisma.sql`"Session"`,
    cutoff: Prisma.sql`expires < NOW()`,
    order: Prisma.sql`expires,id`,
  },
  {
    name: "verificationTokens",
    table: Prisma.sql`"VerificationToken"`,
    cutoff: Prisma.sql`expires < NOW()`,
    order: null,
  },
  // auth-rate stores the window END, including the 24-hour global window.
  {
    name: "rateBuckets",
    table: Prisma.sql`"RateBucket"`,
    cutoff: Prisma.sql`expires < NOW() - INTERVAL '24 hours'`,
    order: null,
  },
  {
    name: "auditEvents",
    table: Prisma.sql`"AuditEvent"`,
    cutoff: Prisma.sql`"createdAt" < NOW() - INTERVAL '12 months'`,
    order: Prisma.sql`"createdAt",id`,
  },
] as const;

class RetentionTargetError extends Error {
  constructor(
    readonly table: string,
    cause: unknown,
  ) {
    super("RETENTION_FAILED", { cause });
  }
}

export async function cleanupPrivacyRecords(db: PrismaClient) {
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET LOCAL statement_timeout = '5s'`;
      const reports = [];
      for (const target of retentionTargets) {
        try {
          const [report] = await tx.$queryRaw<
            Array<{ deleted: number; pending: boolean }>
          >(
            target.order
              ? Prisma.sql`
        WITH candidates AS MATERIALIZED (
          SELECT id FROM ${target.table} WHERE ${target.cutoff}
          ORDER BY ${target.order} LIMIT ${retentionBatchSize + 1}
        ), removed AS (
          DELETE FROM ${target.table} WHERE id IN (
            SELECT id FROM candidates LIMIT ${retentionBatchSize}
          ) AND ${target.cutoff} RETURNING 1
        )
        SELECT (SELECT count(*)::int FROM removed) AS deleted,
          EXISTS(SELECT 1 FROM candidates OFFSET ${retentionBatchSize}) AS pending`
              : Prisma.sql`WITH removed AS (
              DELETE FROM ${target.table} WHERE ${target.cutoff} RETURNING 1
            ) SELECT count(*)::int AS deleted, false AS pending FROM removed`,
          );
          reports.push({ table: target.name, ...report });
        } catch (error) {
          throw new RetentionTargetError(target.name, error);
        }
      }
      return reports;
    },
    { timeout: 10000 },
  );
}

/** Durable, atomic rolling 24-hour gate, including failed attempts.
 * All failures (including claiming/reporting) stay isolated from refresh work. */
export async function maintainPrivacyRetention(db: PrismaClient) {
  let stage: "claim" | "cleanup" | "record" = "claim";
  const logFailure = (error: unknown) =>
    console.error(
      JSON.stringify({
        event: "privacy-retention-failed",
        stage,
        ...refreshDiagnostics(
          error instanceof RetentionTargetError ? error.cause : error,
        ),
        ...(error instanceof RetentionTargetError
          ? { table: error.table }
          : {}),
      }),
    );
  try {
    const claimed = await db.$executeRaw`
      INSERT INTO "AppMetadata" (key,value,"updatedAt")
      VALUES (${retentionKey},'attempting',NOW())
      ON CONFLICT (key) DO UPDATE SET value='attempting',"updatedAt"=NOW()
      WHERE "AppMetadata"."updatedAt" <= NOW() - INTERVAL '24 hours'`;
    if (!claimed) return { skipped: true };
    stage = "cleanup";
    let reports;
    try {
      reports = await cleanupPrivacyRecords(db);
    } catch (error) {
      // Log the original failure before recording it, so a second DB error
      // cannot hide the target or cause. The claim timestamp remains unchanged.
      logFailure(error);
      stage = "record";
      await db.$executeRaw`UPDATE "AppMetadata" SET value='{"status":"failed"}' WHERE key=${retentionKey}`;
      return { skipped: false, failed: true };
    }
    stage = "record";
    // Keep the attempt timestamp unchanged so completion does not move the gate.
    await db.$executeRaw`UPDATE "AppMetadata" SET value=${JSON.stringify({ status: "succeeded", reports })} WHERE key=${retentionKey}`;
    console.log(JSON.stringify({ event: "privacy-retention", reports }));
    return { skipped: false, reports };
  } catch (error) {
    logFailure(error);
    return { skipped: false, failed: true };
  }
}
