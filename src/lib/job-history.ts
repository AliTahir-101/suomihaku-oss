import type { PrismaClient } from "@prisma/client";
/** Local maintenance only until production retention and role grants are reviewed.
 * Re-check eligibility while deleting; never infer completion from an old lease. */
export async function jobHistory(db: PrismaClient, apply = false) {
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET LOCAL statement_timeout = '5s'`;
      const rows = await tx.$queryRaw<Array<{ id: string; jobKey: string }>>`
      SELECT j.id,j."jobKey" FROM "JobRun" j
      WHERE j.status IN ('succeeded','failed')
        AND j."finishedAt" < NOW() - INTERVAL '30 days'
        AND j."claimToken" IS NULL AND j."leaseUntil" IS NULL
        AND COALESCE(j.result->>'pending','false')='false'
        AND (j.status='succeeded' OR NOT (COALESCE(j.result,'{}'::jsonb) ? 'nextYear'))
        AND (SELECT count(*) FROM (
          SELECT 1 FROM "JobRun" n WHERE n."jobKey"=j."jobKey"
            AND n."sourceMode"=j."sourceMode" AND n.status IN ('succeeded','failed')
            AND n."finishedAt" IS NOT NULL
            AND (n."createdAt",n.id) > (j."createdAt",j.id)
          LIMIT 5
        ) recent) = 5
      ORDER BY j."createdAt",j.id LIMIT 100 FOR UPDATE OF j SKIP LOCKED`;
      if (!apply) return { candidates: rows, deleted: 0, batchLimit: 100 };
      const deleted = rows.length
        ? await tx.jobRun.deleteMany({
            where: {
              id: { in: rows.map((r) => r.id) },
              status: { in: ["succeeded", "failed"] },
              claimToken: null,
              leaseUntil: null,
            },
          })
        : { count: 0 };
      return { candidates: rows, deleted: deleted.count, batchLimit: 100 };
    },
    { timeout: 10000 },
  );
}
