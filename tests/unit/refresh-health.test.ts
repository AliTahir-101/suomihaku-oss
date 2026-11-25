import { test } from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import {
  jobIsStale,
  ptvStatusLine,
  reportRefreshFailures,
  type PtvImportStatus,
} from "../../src/lib/refresh-health";

const ptvRow = (over: Partial<PtvImportStatus> = {}): PtvImportStatus => ({
  enabled: true,
  sourceMode: "live",
  nextRunAt: new Date("2026-11-04T00:00:00Z"),
  latestStatus: "succeeded",
  latestError: null,
  latestFinishedAt: new Date("2026-11-03T02:00:00Z"),
  lastSuccessAt: new Date("2026-11-03T02:00:00Z"),
  lastPublishedAt: new Date("2026-11-03T02:05:00Z"),
  ...over,
});

void test("refresh alert includes safe failure codes and Helsinki time, without arbitrary result data", async () => {
  let html = "";
  let attempts = 0;
  const db = {
    appMetadata: { findUnique: async () => null, update: async () => ({}) },
    $queryRaw: async (strings: TemplateStringsArray) => {
      const sql = strings.join("?");
      if (sql.includes("ptv-finland-import")) {
        assert.doesNotMatch(sql, /SELECT \*/);
        assert.doesNotMatch(sql, /LIMIT 20/);
        assert.match(sql, /LIMIT 1/);
        return [ptvRow({ latestStatus: "failed", latestError: "PTV_SCHEMA" })];
      }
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
    send: async (mail: { subject: string; html: string }) => {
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
      if (sql.includes("ptv-finland-import")) return [ptvRow()];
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
    send: async (mail: { subject: string; html: string }) => {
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
    send: async (mail: { subject: string; html: string }) => {
      html = mail.html;
    },
  });
  assert.match(html, /JobRun: SELECT/);
  assert.match(html, /health could not be read/);
  assert.match(html, /PTV Finland import: status could not be read/);
  assert.doesNotMatch(html, /private@/);
});

void test("a healthy day sends an all-clear with a succeeded PTV line and publication time", async () => {
  const sent: Array<{ subject: string; html: string }> = [];
  let attempts = 0;
  const db = {
    appMetadata: { findUnique: async () => null, update: async () => ({}) },
    $queryRaw: async (strings: TemplateStringsArray) => {
      const sql = strings.join("?");
      if (sql.includes("ptv-finland-import")) return [ptvRow()];
      return [];
    },
    $executeRaw: async () => (attempts++ === 0 ? 1 : 0),
  } as unknown as PrismaClient;
  const options = {
    now: new Date("2026-11-03T12:00:00Z"),
    recipient: "contributor@example.test",
    key: "fake",
    send: async (mail: { subject: string; html: string }) => {
      sent.push(mail);
    },
  };
  await reportRefreshFailures(db, options);
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.subject, "Suomihaku daily data refresh: OK");
  assert.match(sent[0]!.html, /All data refreshes are healthy/);
  assert.match(
    sent[0]!.html,
    /PTV Finland import: succeeded 3 Nov 2026, 04:00:00/,
  );
  assert.match(sent[0]!.html, /published 3 Nov 2026, 04:05:00/);
  await reportRefreshFailures(db, options);
  assert.equal(sent.length, 1, "one durable email per day");
});

void test("a healthy all-clear does not suppress a later failure alert the same day", async () => {
  const sent: Array<{ subject: string; html: string }> = [];
  const claimed = new Set<string>();
  let failing = false;
  const db = {
    appMetadata: {
      findUnique: async ({ where: { key } }: { where: { key: string } }) =>
        claimed.has(key) ? { key } : null,
      update: async () => ({}),
    },
    $queryRaw: async (strings: TemplateStringsArray) => {
      const sql = strings.join("?");
      if (sql.includes("ptv-finland-import")) return [ptvRow()];
      if (sql.includes('AS "lastSuccess"')) return [];
      return failing
        ? [
            {
              jobKey: "statfin-rents-import",
              errorCode: "IMPORT_FAILED",
              finishedAt: new Date("2026-11-03T01:00:00Z"),
              failure: {},
            },
          ]
        : [];
    },
    $executeRaw: async (_s: TemplateStringsArray, key: string) => {
      if (claimed.has(key)) return 0;
      claimed.add(key);
      return 1;
    },
  } as unknown as PrismaClient;
  const options = {
    now: new Date("2026-11-03T12:00:00Z"),
    recipient: "contributor@example.test",
    key: "fake",
    send: async (mail: { subject: string; html: string }) => {
      sent.push(mail);
    },
  };
  await reportRefreshFailures(db, options);
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.subject, "Suomihaku daily data refresh: OK");
  failing = true;
  await reportRefreshFailures(db, options);
  assert.equal(sent.length, 2, "a later failure still sends after an all-clear");
  assert.equal(sent[1]!.subject, "Suomihaku data refresh needs attention");
  assert.match(sent[1]!.html, /statfin-rents-import: IMPORT_FAILED/);
  await reportRefreshFailures(db, options);
  assert.equal(sent.length, 2, "the failure alert is one per day");
  assert.ok(claimed.has("refresh-ok:2026-11-03"));
  assert.ok(claimed.has("refresh-alert:2026-11-03"));
});

void test("an all-clear never follows a problem alert the same day", async () => {
  const sent: Array<{ subject: string; html: string }> = [];
  const claimed = new Set<string>();
  let failing = true;
  const db = {
    appMetadata: {
      findUnique: async ({ where: { key } }: { where: { key: string } }) =>
        claimed.has(key) ? { key } : null,
      update: async () => ({}),
    },
    $queryRaw: async (strings: TemplateStringsArray) => {
      const sql = strings.join("?");
      if (sql.includes("ptv-finland-import")) return [ptvRow()];
      if (sql.includes('AS "lastSuccess"')) return [];
      return failing
        ? [
            {
              jobKey: "statfin-rents-import",
              errorCode: "IMPORT_FAILED",
              finishedAt: new Date("2026-11-03T01:00:00Z"),
              failure: {},
            },
          ]
        : [];
    },
    $executeRaw: async (_s: TemplateStringsArray, key: string) => {
      if (claimed.has(key)) return 0;
      claimed.add(key);
      return 1;
    },
  } as unknown as PrismaClient;
  const options = {
    now: new Date("2026-11-03T12:00:00Z"),
    recipient: "contributor@example.test",
    key: "fake",
    send: async (mail: { subject: string; html: string }) => {
      sent.push(mail);
    },
  };
  await reportRefreshFailures(db, options);
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.subject, "Suomihaku data refresh needs attention");
  failing = false;
  await reportRefreshFailures(db, options);
  assert.equal(sent.length, 1, "no all-clear after a problem alert");
  assert.ok(!claimed.has("refresh-ok:2026-11-03"));
});

void test("an unrelated failure flags attention but still reports the PTV success honestly", async () => {
  const sent: Array<{ subject: string; html: string }> = [];
  const db = {
    appMetadata: { findUnique: async () => null, update: async () => ({}) },
    $queryRaw: async (strings: TemplateStringsArray) => {
      const sql = strings.join("?");
      if (sql.includes("ptv-finland-import")) return [ptvRow()];
      if (sql.includes('AS "lastSuccess"')) return [];
      return [
        {
          jobKey: "statfin-rents-import",
          errorCode: "IMPORT_FAILED",
          finishedAt: new Date("2026-11-03T01:00:00Z"),
          failure: {},
        },
      ];
    },
    $executeRaw: async () => 1,
  } as unknown as PrismaClient;
  await reportRefreshFailures(db, {
    now: new Date("2026-11-03T12:00:00Z"),
    recipient: "contributor@example.test",
    key: "fake",
    send: async (mail: { subject: string; html: string }) => {
      sent.push(mail);
    },
  });
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.subject, "Suomihaku data refresh needs attention");
  assert.match(sent[0]!.html, /statfin-rents-import: IMPORT_FAILED/);
  assert.match(sent[0]!.html, /PTV Finland import: succeeded/);
});

void test("a disabled PTV schedule is reported honestly on an otherwise healthy day", async () => {
  const sent: Array<{ subject: string; html: string }> = [];
  const db = {
    appMetadata: { findUnique: async () => null, update: async () => ({}) },
    $queryRaw: async (strings: TemplateStringsArray) => {
      const sql = strings.join("?");
      if (sql.includes("ptv-finland-import"))
        return [
          ptvRow({
            enabled: false,
            latestStatus: null,
            lastSuccessAt: new Date("2026-10-20T02:00:00Z"),
            lastPublishedAt: null,
          }),
        ];
      return [];
    },
    $executeRaw: async () => 1,
  } as unknown as PrismaClient;
  await reportRefreshFailures(db, {
    now: new Date("2026-11-03T12:00:00Z"),
    recipient: "contributor@example.test",
    key: "fake",
    send: async (mail: { subject: string; html: string }) => {
      sent.push(mail);
    },
  });
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.subject, "Suomihaku daily data refresh: OK");
  assert.match(
    sent[0]!.html,
    /PTV Finland import: disabled; last success 20 Oct 2026, 05:00:00/,
  );
});

void test("a stale running PTV import flags attention with a running status line", async () => {
  const sent: Array<{ subject: string; html: string }> = [];
  const db = {
    appMetadata: { findUnique: async () => null, update: async () => ({}) },
    $queryRaw: async (strings: TemplateStringsArray) => {
      const sql = strings.join("?");
      if (sql.includes("ptv-finland-import"))
        return [
          ptvRow({
            latestStatus: "running",
            lastSuccessAt: new Date("2026-10-01T02:00:00Z"),
          }),
        ];
      if (sql.includes('AS "lastSuccess"'))
        return [
          {
            jobKey: "ptv-finland-import",
            lastSuccess: new Date("2026-10-01T02:00:00Z"),
          },
        ];
      return [];
    },
    $executeRaw: async () => 1,
  } as unknown as PrismaClient;
  await reportRefreshFailures(db, {
    now: new Date("2026-11-03T12:00:00Z"),
    recipient: "contributor@example.test",
    key: "fake",
    send: async (mail: { subject: string; html: string }) => {
      sent.push(mail);
    },
  });
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.subject, "Suomihaku data refresh needs attention");
  assert.match(
    sent[0]!.html,
    /PTV Finland import: running; last success 1 Oct 2026, 05:00:00/,
  );
});

void test("ptvStatusLine reports a missing schedule without inventing a run", () => {
  assert.match(ptvStatusLine(null), /no schedule configured/);
  assert.match(
    ptvStatusLine(ptvRow({ enabled: null })),
    /no schedule configured/,
  );
});
