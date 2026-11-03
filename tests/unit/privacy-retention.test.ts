import { test } from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient, Prisma } from "@prisma/client";
import {
  cleanupPrivacyRecords,
  maintainPrivacyRetention,
  retentionBatchSize,
} from "../../src/lib/privacy-retention";

function fixture(failure?: "claim" | "cleanup" | "report", cause?: Error) {
  const statements: Prisma.Sql[] = [];
  let now = 0;
  let lastAttempt = -Infinity;
  let transactions = 0;
  const db = {
    async $executeRaw(strings: TemplateStringsArray) {
      const sql = strings.join("?");
      if (sql.includes("INSERT")) {
        if (failure === "claim") throw cause ?? Error("private database error");
        assert.match(sql, /ON CONFLICT \(key\) DO UPDATE/);
        assert.match(sql, /"updatedAt" <= NOW\(\) - INTERVAL '24 hours'/);
        if (now - lastAttempt < 86400000) return 0;
        lastAttempt = now;
        return 1;
      }
      if (failure === "report") throw cause ?? Error("private reporting error");
      assert.doesNotMatch(sql, /SET[^]*updatedAt/);
      return 1;
    },
    async $transaction(run: (tx: object) => Promise<unknown>, options: object) {
      transactions++;
      assert.deepEqual(options, { timeout: 10000 });
      return run({
        async $executeRaw(strings: TemplateStringsArray) {
          assert.match(strings.join(""), /statement_timeout = '5s'/);
        },
        async $queryRaw(sql: Prisma.Sql) {
          if (failure === "cleanup") throw cause ?? Error("private row data");
          statements.push(sql);
          return [{ deleted: 100, pending: true }];
        },
      });
    },
  };
  return {
    db: db as unknown as PrismaClient,
    statements,
    advance: (ms: number) => (now += ms),
    transactions: () => transactions,
  };
}

for (const failure of ["claim", "cleanup", "report"] as const) {
  void test(`retention ${failure} logs permission code and stage without row data`, async (t) => {
    const lines: string[] = [];
    t.mock.method(console, "error", (line: string) => lines.push(line));
    const cause = Object.assign(
      new Error("Key (email)=(person@example.test) token=secret"),
      {
        name: "PrismaClientKnownRequestError",
        code: "P2010",
        meta: { code: "42501" },
      },
    );
    await maintainPrivacyRetention(fixture(failure, cause).db);
    assert.equal(lines.length, 1);
    const entry = JSON.parse(lines[0]);
    assert.equal(entry.stage, failure === "report" ? "record" : failure);
    assert.equal(entry.sqlState, "42501");
    assert.equal(entry.prismaCode, "P2010");
    assert.equal(entry.table, failure === "cleanup" ? "sessions" : undefined);
    assert.doesNotMatch(lines[0], /person@|Key \(|token=|secret/);
  });
}

void test("retention uses only non-secret columns, no locks, and bounded id batches with rechecked eligibility", async () => {
  const f = fixture();
  const reports = await cleanupPrivacyRecords(f.db);
  assert.equal(reports.length, 4);
  assert.ok(reports.every((r) => r.deleted === 100 && r.pending));
  const predicates = [
    "expires < NOW()",
    "expires < NOW()",
    "expires < NOW() - INTERVAL '24 hours'",
    "\"createdAt\" < NOW() - INTERVAL '12 months'",
  ];
  const tables = [
    '"Session"',
    '"VerificationToken"',
    '"RateBucket"',
    '"AuditEvent"',
  ];
  f.statements.forEach((query, i) => {
    assert.ok(query.sql.includes(`DELETE FROM ${tables[i]}`));
    assert.doesNotMatch(
      query.sql,
      /FOR UPDATE|SKIP LOCKED|\b(token|identifier|key|sessionToken|userId|actorId|detail)\b/,
    );
    assert.equal(
      query.sql.split(predicates[i]).length - 1,
      i === 0 || i === 3 ? 2 : 1,
    );
    if (i === 0 || i === 3) {
      assert.match(query.sql, /SELECT id FROM/);
      assert.ok(
        query.sql.includes(
          i === 0 ? "ORDER BY expires,id" : 'ORDER BY "createdAt",id',
        ),
      );
      assert.deepEqual(query.values, [
        retentionBatchSize + 1,
        retentionBatchSize,
        retentionBatchSize,
      ]);
      assert.match(query.sql, /EXISTS\(SELECT 1 FROM candidates OFFSET/);
    } else {
      assert.match(query.sql, /WITH removed AS/);
      assert.match(query.sql, /false AS pending/);
      assert.equal(query.values.length, 0);
    }
    assert.doesNotMatch(query.sql, /RETURNING \*/);
  });
});

void test("a durable claim permits only one concurrent attempt per rolling 24 hours", async () => {
  const f = fixture();
  const results = await Promise.all([
    maintainPrivacyRetention(f.db),
    maintainPrivacyRetention(f.db),
  ]);
  assert.equal(results.filter((r) => r.skipped).length, 1);
  assert.equal(f.transactions(), 1);
  f.advance(86400000 - 1);
  assert.deepEqual(await maintainPrivacyRetention(f.db), { skipped: true });
  f.advance(1);
  assert.equal((await maintainPrivacyRetention(f.db)).skipped, false);
  assert.equal(f.transactions(), 2);
});

for (const failure of ["claim", "cleanup", "report"] as const) {
  void test(`retention ${failure} failure does not prevent subsequent refresh work`, async () => {
    const f = fixture(failure);
    let refreshed = false;
    const result = await maintainPrivacyRetention(f.db);
    await Promise.resolve().then(() => {
      refreshed = true;
    });
    assert.equal(refreshed, true);
    assert.deepEqual(result, { skipped: false, failed: true });
    if (failure !== "claim")
      assert.deepEqual(await maintainPrivacyRetention(f.db), { skipped: true });
  });
}
