import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { cleanupPrivacyRecords } from "../../src/lib/privacy-retention";

/** Only the disposable integration database may call this. Role, ACLs and rows
 * are transaction-local test setup and are rolled back together, even on failure. */
export async function verifyRetentionRole(db: PrismaClient) {
  const [{ name }] = await db.$queryRaw<
    Array<{ name: string }>
  >`SELECT current_database() AS name`;
  assert.match(name, /^suomihaku_test_[a-f0-9]{32}$/);
  const role = Prisma.raw(
    '"retention_test_' + randomUUID().replaceAll("-", "") + '"',
  );
  const rollback = Error("rollback disposable role fixture");
  try {
    await db.$transaction(
      async (tx) => {
        await tx.$executeRaw(
          Prisma.sql`CREATE ROLE ${role} NOLOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT`,
        );
        await tx.$executeRaw(
          Prisma.sql`GRANT USAGE ON SCHEMA public TO ${role}`,
        );
        await tx.$executeRaw(
          Prisma.sql`GRANT SELECT (id,expires), DELETE ON "Session" TO ${role}`,
        );
        await tx.$executeRaw(
          Prisma.sql`GRANT SELECT (expires), DELETE ON "VerificationToken", "RateBucket" TO ${role}`,
        );
        await tx.$executeRaw(
          Prisma.sql`GRANT SELECT, INSERT, DELETE ON "AuditEvent" TO ${role}`,
        );
        // Isolate cutoffs from other suites; the enclosing rollback restores them.
        await tx.session.deleteMany();
        await tx.verificationToken.deleteMany();
        await tx.rateBucket.deleteMany();
        await tx.auditEvent.deleteMany();
        const user = await tx.user.create({
          data: { email: "retention-role@example.test" },
        });
        await tx.session.createMany({
          data: Array.from({ length: 102 }, (_, i) => ({
            id: `retention-${i}`,
            sessionToken: `synthetic-session-${i}`,
            userId: user.id,
            expires: new Date(Date.now() + (i === 101 ? 86400000 : -86400000)),
          })),
        });
        await tx.auditEvent.createMany({
          data: Array.from({ length: 102 }, (_, i) => ({
            id: `retention-${i}`,
            actorId: "synthetic",
            action: "fixture",
            target: "fixture",
            detail: {},
            createdAt: new Date(Date.now() - (i === 101 ? 0 : 400 * 86400000)),
          })),
        });
        await tx.verificationToken.createMany({
          data: [
            {
              identifier: "expired",
              token: "synthetic-expired",
              expires: new Date(0),
            },
            {
              identifier: "fresh",
              token: "synthetic-fresh",
              expires: new Date(Date.now() + 86400000),
            },
          ],
        });
        await tx.rateBucket.createMany({
          data: [
            { key: "expired", count: 1, expires: new Date(0) },
            {
              key: "recent",
              count: 1,
              expires: new Date(Date.now() - 3600000),
            },
            {
              key: "fresh",
              count: 1,
              expires: new Date(Date.now() + 86400000),
            },
          ],
        });
        await tx.$executeRaw(Prisma.sql`SET LOCAL ROLE ${role}`);
        const restricted = {
          $transaction: (run: (client: typeof tx) => Promise<unknown>) =>
            run(tx),
        } as unknown as PrismaClient;
        assert.deepEqual(await cleanupPrivacyRecords(restricted), [
          { table: "sessions", deleted: 100, pending: true },
          { table: "verificationTokens", deleted: 1, pending: false },
          { table: "rateBuckets", deleted: 1, pending: false },
          { table: "auditEvents", deleted: 100, pending: true },
        ]);
        const remaining = await cleanupPrivacyRecords(restricted);
        assert.equal(remaining[0].deleted, 1);
        assert.equal(remaining[3].deleted, 1);
        assert.ok(remaining.every((r) => !r.pending));
        for (const query of [
          Prisma.sql`SELECT "sessionToken" FROM "Session"`,
          Prisma.sql`SELECT token FROM "VerificationToken"`,
          Prisma.sql`SELECT identifier FROM "VerificationToken"`,
          Prisma.sql`SELECT key FROM "RateBucket"`,
          Prisma.sql`UPDATE "Session" SET expires=NOW()`,
          Prisma.sql`UPDATE "AuditEvent" SET "createdAt"=NOW()`,
        ]) {
          await tx.$executeRaw`SAVEPOINT denied_operation`;
          await assert.rejects(tx.$queryRaw(query), (error: unknown) => {
            const e = error as {
              meta?: { code?: string };
              cause?: { code?: string };
            };
            return (
              e.meta?.code === "42501" ||
              e.cause?.code === "42501" ||
              /permission denied/i.test(String(error))
            );
          });
          await tx.$executeRaw`ROLLBACK TO SAVEPOINT denied_operation`;
        }
        await tx.$executeRaw`RESET ROLE`;
        assert.deepEqual(
          (await tx.session.findMany({ select: { id: true } })).map(
            (r) => r.id,
          ),
          ["retention-101"],
        );
        assert.equal(await tx.auditEvent.count(), 1);
        assert.equal(
          (await tx.auditEvent.findFirstOrThrow()).id,
          "retention-101",
        );
        assert.equal(
          (await tx.verificationToken.findFirstOrThrow()).identifier,
          "fresh",
        );
        assert.equal(await tx.verificationToken.count(), 1);
        assert.deepEqual(
          (
            await tx.rateBucket.findMany({
              orderBy: { key: "asc" },
              select: { key: true },
            })
          ).map((r) => r.key),
          ["fresh", "recent"],
        );
        throw rollback;
      },
      { timeout: 30000 },
    );
  } catch (error) {
    if (error !== rollback) throw error;
  }
  console.log(
    "PASS restricted retention role: counts, cutoffs, 100-row caps/pending, denied secret reads and timestamp updates (ACL fixture rolled back)",
  );
}
