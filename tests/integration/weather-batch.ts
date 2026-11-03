import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { nightlyChunk } from "../fixtures/weather-history-nightly";
import { refreshWeatherHistory } from "../../src/lib/weather/history-refresh";
import { historyRefreshPlan } from "../../src/lib/weather/history-policy";

export async function verifyWeatherBatch(db: PrismaClient, queries: string[]) {
  const id = "weather-round3",
    other = "weather-other-build";
  const now = Date.parse("2026-11-03T02:00:00Z");
  const plan = historyRefreshPlan(now);
  const load = async (start: string, end: string) =>
    nightlyChunk(start, end, 270);
  await db.weatherHistoryBuild.create({
    data: { id, start: plan.correctionStart, end: plan.end, metadata: {} },
  });
  await db.appMetadata.upsert({
    where: { key: "weather-history-local" },
    create: { key: "weather-history-local", value: id },
    update: { value: id },
  });
  const runMeasured = async () => {
    queries.length = 0;
    const start = performance.now();
    const result = await refreshWeatherHistory(db, {
      now,
      load: async (s, e) => {
        assert.ok(
          !queries.some((q) => /^BEGIN/i.test(q)),
          "FMI fetch finishes before opening transaction",
        );
        return load(s, e);
      },
    });
    const elapsed = performance.now() - start;
    assert.ok(
      elapsed < 30000,
      `270 x 35 fixture must finish under 30 seconds (actual ${Math.round(elapsed)} ms)`,
    );
    assert.ok(
      queries.length <= 30,
      `bounded total database round trips: ${queries.length}`,
    );
    assert.equal(
      queries.filter((q) => /SELECT.*"WeatherHistoryStation"/s.test(q)).length,
      1,
    );
    assert.equal(
      queries.filter((q) => /INSERT INTO "WeatherHistoryStation"/.test(q))
        .length,
      2,
    );
    const omissions = queries.filter((q) =>
      /DELETE FROM "WeatherHistoryDay"/.test(q),
    );
    assert.equal(omissions.length, 2);
    for (const q of omissions) {
      assert.match(q, /AS MATERIALIZED/);
      assert.equal(q.match(/jsonb_to_recordset/g)?.length, 1);
    }
    console.log(
      `Weather full-size fixture: ${queries.length} queries, ${Math.round(elapsed)} ms`,
    );
    return result;
  };
  await runMeasured();
  assert.equal(
    await db.weatherHistoryDay.count({ where: { buildId: id } }),
    270 * 35,
  );
  assert.equal((await runMeasured()).changed, 0);
  // An omitted row in the range disappears; same date in another build and
  // same station outside the range must survive. Omitting <5% passes coverage.
  const row = {
    stationId: "omitted",
    mean: 1,
    minimum: 1,
    maximum: 1,
    rain: 0,
    snow: 0,
  };
  await db.weatherHistoryDay.createMany({
    data: [
      { ...row, buildId: id, day: plan.correctionStart },
      { ...row, buildId: id, day: "2026-01-01" },
      { ...row, buildId: other, day: plan.correctionStart },
    ],
  });
  assert.equal((await runMeasured()).changed, 1);
  assert.equal(
    await db.weatherHistoryDay.count({
      where: { buildId: id, stationId: "omitted", day: plan.correctionStart },
    }),
    0,
  );
  assert.equal(
    await db.weatherHistoryDay.count({ where: { stationId: "omitted" } }),
    2,
  );
  await db.weatherHistoryStation.delete({
    where: { buildId_stationId: { buildId: id, stationId: "100269" } },
  });
  await refreshWeatherHistory(db, {
    now,
    load: async (s, e) => {
      const c = await load(s, e);
      c.stations = c.stations.map((station, i) => ({
        ...station,
        latitude:
          station.latitude +
          (i === 0 || (i === 1 && s === plan.requests[1].start) ? 1 : 0),
        name: "Renamed " + station.name,
        region: "Updated",
      }));
      return c;
    },
  });
  const stations = await db.weatherHistoryStation.findMany({
    where: { buildId: id },
    orderBy: { stationId: "asc" },
  });
  assert.equal((stations[0].periods as unknown[]).length, 2);
  assert.equal((stations[1].periods as unknown[]).length, 2);
  assert.equal((stations[269].periods as unknown[]).length, 1);
  assert.equal(
    (stations[0].periods as Array<{ end: string }>).at(-1)?.end,
    plan.end,
  );
  assert.equal(stations[0].region, "Updated");
  assert.match(stations[0].name, /^Renamed/);
  await db.weatherHistoryStation.update({
    where: { buildId_stationId: { buildId: id, stationId: "100000" } },
    data: {
      periods: Array.from({ length: 100 }, () => ({
        start: plan.correctionStart,
        end: plan.end,
      })),
    },
  });
  await assert.rejects(
    refreshWeatherHistory(db, { now, load }),
    /WEATHER_STATION_HISTORY_LIMIT/,
  );
  assert.equal(
    (
      await db.weatherHistoryStation.findUniqueOrThrow({
        where: { buildId_stationId: { buildId: id, stationId: "100000" } },
      })
    ).latitude,
    stations[0].latitude,
  );
  await db.appMetadata.delete({ where: { key: "weather-history-local" } });
  console.log(
    "PASS set-based weather: 270 x 35, bounded queries/time, omission scope, moved/new/renamed periods, 100-period rollback",
  );
}
