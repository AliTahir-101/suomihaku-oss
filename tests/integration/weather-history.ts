import { configureJob, queueJob } from "../../src/lib/jobs";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { refreshWeatherHistory } from "../../src/lib/weather/history-refresh";
import type { HistoryChunk } from "../../src/lib/weather/history-parse";
export async function verifyWeatherHistory(db: PrismaClient) {
  await assert.rejects(
    configureJob(
      db,
      "weather-test",
      { enabled: true, intervalHours: 24, revision: 0, sourceMode: "fixture" },
      "fmi-weather-history",
    ),
    /Invalid schedule/,
  );
  await assert.rejects(
    queueJob(db, "weather-test", false, "fmi-weather-history", "fixture"),
    /requires live/,
  );
  const now = Date.parse("2026-10-15T19:00:00Z"),
    id = "weather-test";
  await db.weatherHistoryBuild.create({
    data: { id, start: "2025-01-01", end: "2026-10-13", metadata: {} },
  });
  await db.appMetadata.create({
    data: { key: "weather-history-local", value: id },
  });
  let mean: number | null = 3;
  const load = async (start: string, end: string): Promise<HistoryChunk> => ({
    start,
    end,
    stations: [
      {
        id: "100001",
        name: "Test",
        region: "Test",
        latitude: 62,
        longitude: 25,
      },
    ],
    rows: Array.from(
      { length: (Date.parse(end) - Date.parse(start)) / 86400000 + 1 },
      (_, i) => ({
        station: "100001",
        day: new Date(Date.parse(start) + i * 86400000)
          .toISOString()
          .slice(0, 10),
        mean,
        minimum: null,
        maximum: 7,
        rain: -1,
        snow: null,
      }),
    ),
  });
  assert.equal((await refreshWeatherHistory(db, { now, load })).changed, 35);
  assert.equal((await refreshWeatherHistory(db, { now, load })).changed, 0);
  mean = null;
  assert.equal((await refreshWeatherHistory(db, { now, load })).changed, 35);
  const before = await db.weatherHistoryDay.findMany({
    where: { buildId: id },
    orderBy: { day: "asc" },
  });
  let calls = 0;
  await assert.rejects(
    refreshWeatherHistory(db, {
      now,
      load: async (s, e) => {
        if (++calls === 2) throw Error("interruption");
        return load(s, e);
      },
    }),
  );
  assert.deepEqual(
    await db.weatherHistoryDay.findMany({
      where: { buildId: id },
      orderBy: { day: "asc" },
    }),
    before,
  );
  await assert.rejects(
    refreshWeatherHistory(db, {
      now,
      load: async (s, e) => {
        const c = await load(s, e);
        return { ...c, rows: c.rows.slice(-1) };
      },
    }),
    /COVERAGE_REGRESSION/,
  );
  await assert.rejects(
    refreshWeatherHistory(db, {
      now,
      load,
      job: { id: "expired", claim: "wrong" },
    }),
    /LEASE/,
  );
  const schedule = await db.jobSchedule.findUnique({
    where: { key: "fmi-weather-history" },
  });
  assert.equal(schedule?.enabled, false);
  await db.appMetadata.delete({ where: { key: "weather-history-local" } });
  console.log(
    "PASS weather history corrections, idempotence, interruption, coverage and lease gates",
  );
}
