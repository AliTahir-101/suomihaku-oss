import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import {
  checkRefreshPermissions,
  helsinkiDay,
  permissionRequirements,
  safePermissionReport,
} from "../../src/lib/refresh-permissions";

void test("permission check reports missing tables, column SELECTs without retention UPDATE and deduplicates durably", async () => {
  let claims = 0,
    reads = 0,
    value = "";
  const db = {
    $executeRaw: async () => (claims++ === 0 ? 1 : 0),
    $queryRaw: async (sql: TemplateStringsArray) => {
      reads++;
      assert.match(sql.join("?"), /to_regclass/);
      assert.match(sql.join("?"), /has_column_privilege/);
      return permissionRequirements.map((r) => ({
        ...r,
        granted:
          r.table !== "WeatherHistoryDay" &&
          !(r.table === "Session" && r.column === "expires"),
      }));
    },
    appMetadata: {
      updateMany: async (args: {
        where: { updatedAt: Date };
        data: { value: string; updatedAt: Date };
      }) => {
        assert.equal(args.where.updatedAt, args.data.updatedAt);
        value = args.data.value;
      },
      findUnique: async () => ({ value }),
    },
  } as unknown as PrismaClient;
  const now = new Date("2026-11-03T22:01:00Z");
  const report = await checkRefreshPermissions(db, now);
  assert.equal(report.day, "2026-11-04");
  assert.equal(report.missing.length, 5);
  assert.ok(
    report.missing.some(
      (r) => r.table === "Session" && r.privilege === "SELECT (expires)",
    ),
  );
  assert.deepEqual(await checkRefreshPermissions(db, now), report);
  assert.equal(reads, 1);
  assert.equal(helsinkiDay(new Date("2026-07-03T21:01:00Z")), "2026-07-04");
});
void test("claim, query and record errors are isolated; persisted report cannot inject email content", async () => {
  for (const stage of ["claim", "query", "record"]) {
    const fail = () => {
      throw Error("secret@example.test");
    };
    const db = {
      $executeRaw: stage === "claim" ? fail : async () => 1,
      $queryRaw: stage === "query" ? fail : async () => [],
      appMetadata: { updateMany: fail },
    } as unknown as PrismaClient;
    assert.equal((await checkRefreshPermissions(db)).failed, true);
  }
  assert.deepEqual(
    safePermissionReport(
      JSON.stringify({
        day: "2026-11-03",
        missing: [{ table: "<secret>", privilege: "DELETE" }],
      }),
      "2026-11-03",
    ).missing,
    [],
  );
});

void test("retention ACL requires only column reads and deletes; PTV unchanged publication needs DELETE", () => {
  for (const table of [
    "Session",
    "VerificationToken",
    "RateBucket",
    "AuditEvent",
  ])
    assert.ok(
      !permissionRequirements.some(
        (r) => r.table === table && r.privilege === "UPDATE",
      ),
    );
  for (const table of ["Session", "VerificationToken", "RateBucket"])
    assert.ok(
      !permissionRequirements.some(
        (r) =>
          r.table === table && r.privilege === "SELECT" && r.column === null,
      ),
    );
  assert.ok(
    permissionRequirements.some(
      (r) => r.table === "PtvBuild" && r.privilege === "DELETE",
    ),
  );
});
