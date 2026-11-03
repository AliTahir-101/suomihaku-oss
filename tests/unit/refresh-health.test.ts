import { test } from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import {
  jobIsStale,
  reportRefreshFailures,
} from "../../src/lib/refresh-health";

void test("refresh alert includes safe failure codes and Helsinki time, without arbitrary result data", async () => {
  let html = "";
  let attempts = 0;
  const db = {
    appMetadata: { findUnique: async () => null, update: async () => ({}) },
    $queryRaw: async (strings: TemplateStringsArray) => {
      const sql = strings.join("?");
      if (sql.includes('AS "lastSuccess"')) return [];
      assert.match(sql, /ORDER BY j\."createdAt" DESC,j.id DESC LIMIT 1/);
      assert.match(sql, /LIMIT 20/);
      assert.doesNotMatch(sql, /SELECT \*/);
      return [
        {
          jobKey: "fmi-weather-history",
          errorCode: "IMPORT_FAILED",
          finishedAt: new Date("2026-11-03T02:01:00Z"),
          failure: {
            prismaCode: "P2010",
            sqlState: "42501",
            table: "WeatherHistoryDay",
            detail: "person@example.test",
            message: "Bearer sk-secret",
            secret: "private",
          },
        },
        {
          jobKey: "ptv-finland-import",
          errorCode: "PTV_SCHEMA",
          finishedAt: new Date("2026-10-24T01:02:00Z"),
          failure: null,
        },
        { jobKey: "<private>", errorCode: "x", finishedAt: null },
      ];
    },
    $executeRaw: async () => (attempts++ === 0 ? 1 : 0),
  } as unknown as PrismaClient;
  const options = {
    recipient: "contributor@example.test",
    key: "fake",
    send: async (mail: { html: string }) => {
      html = mail.html;
    },
  };
  await reportRefreshFailures(db, options);
  assert.match(
    html,
    /fmi-weather-history: IMPORT_FAILED \(P2010; 42501; WeatherHistoryDay; Database permission denied\)/,
  );
  assert.match(html, /ptv-finland-import: PTV_SCHEMA/);
  assert.match(html, /3 Nov 2026, 04:01:00/);
  assert.match(html, /24 Oct 2026, 04:02:00/);
  assert.match(html, /Europe\/Helsinki/);
  assert.doesNotMatch(html, /private|person@|Bearer|sk-secret/);
  html = "";
  await reportRefreshFailures(db, options);
  assert.equal(html, "", "one durable attempt per day");
});

void test("staleness uses 2x cadence, weather 48h, exact boundary and never-run", () => {
  const now = Date.parse("2026-11-03T12:00:00Z");
  for (const [key, interval, hours] of [
    ["statfin-population-import", 168, 336],
    ["statfin-rents-import", 720, 1440],
    ["fmi-weather-history", 168, 48],
  ] as const) {
    assert.equal(jobIsStale(key, interval, null, now), true);
    assert.equal(
      jobIsStale(key, interval, new Date(now - hours * 3600000), now),
      true,
    );
    assert.equal(
      jobIsStale(key, interval, new Date(now - hours * 3600000 + 1), now),
      false,
    );
  }
});
void test("daily email includes stale queued/running/never-run jobs and missing privileges without latest failure", async () => {
  let html = "",
    attempts = 0;
  const db = {
    appMetadata: { findUnique: async () => null, update: async () => ({}) },
    $queryRaw: async (strings: TemplateStringsArray) => {
      const sql = strings.join("?");
      if (!sql.includes('AS "lastSuccess"')) return [];
      assert.match(sql, /s.enabled/);
      assert.match(sql, /j."sourceMode"=s."sourceMode"/);
      assert.match(sql, /LIMIT 1/);
      assert.match(sql, /LIMIT 20/);
      assert.doesNotMatch(sql, /r.status='failed'/);
      return [
        { jobKey: "queued-job", lastSuccess: null },
        {
          jobKey: "running-job",
          lastSuccess: new Date("2026-10-01T00:00:00Z"),
        },
      ];
    },
    $executeRaw: async () => (attempts++ === 0 ? 1 : 0),
  } as unknown as PrismaClient;
  const options = {
    now: new Date("2026-11-03T12:00:00Z"),
    recipient: "contributor@example.test",
    key: "fake",
    permissions: {
      day: "2026-11-03",
      missing: [{ table: "Session", privilege: "DELETE" }],
    },
    send: async (mail: { html: string }) => {
      html = mail.html;
    },
  };
  await reportRefreshFailures(db, options);
  assert.match(html, /queued-job: stale; last success: never succeeded/);
  assert.match(html, /running-job: stale/);
  assert.match(html, /1 Oct 2026, 03:00:00/);
  assert.match(html, /Session: DELETE/);
  html = "";
  await reportRefreshFailures(db, options);
  assert.equal(html, "");
});

void test("missing job tables do not hide permission findings from the daily alert", async () => {
  let html = "";
  const db = {
    appMetadata: { findUnique: async () => null, update: async () => ({}) },
    $queryRaw: async () => {
      throw Object.assign(Error("private@example.test"), { code: "42P01" });
    },
    $executeRaw: async () => 1,
  } as unknown as PrismaClient;
  await reportRefreshFailures(db, {
    now: new Date("2026-11-03T12:00:00Z"),
    recipient: "contributor@example.test",
    key: "fake",
    permissions: {
      day: "2026-11-03",
      missing: [{ table: "JobRun", privilege: "SELECT" }],
    },
    send: async (mail) => {
      html = mail.html;
    },
  });
  assert.match(html, /JobRun: SELECT/);
  assert.match(html, /health could not be read/);
  assert.doesNotMatch(html, /private@/);
});
