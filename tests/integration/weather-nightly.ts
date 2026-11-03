import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import {
  initialHistoryChunks,
  nightlyChunk,
} from "../fixtures/weather-history-nightly";
import { refreshWeatherHistory } from "../../src/lib/weather/history-refresh";

export async function verifyWeatherNightly(db: PrismaClient) {
  // Match the initial importer: batch insert rows, aggregate station periods,
  // create the build last and publish using NOW() into TIMESTAMPTZ(3).
  for (const recentCount of [242, 270]) {
    const id = `nightly-history-${recentCount}`;
    const chunks = initialHistoryChunks(recentCount);
    const stations = new Map<
      string,
      {
        station: (typeof chunks)[number]["stations"][number];
        periods: object[];
      }
    >();
    for (const c of chunks) {
      for (const station of c.stations)
        stations.set(station.id, {
          station,
          periods: [
            ...(stations.get(station.id)?.periods ?? []),
            { start: c.start, end: c.end, ...station },
          ],
        });
      for (let offset = 0; offset < c.rows.length; offset += 1000) {
        const json = JSON.stringify(c.rows.slice(offset, offset + 1000));
        await db.$executeRaw`INSERT INTO "WeatherHistoryDay" SELECT ${id},x.station,x.day,x.mean,x.minimum,x.maximum,x.rain,x.snow FROM jsonb_to_recordset(${json}::jsonb) AS x(station text,day text,mean float8,minimum float8,maximum float8,rain float8,snow float8)`;
      }
    }
    for (const { station: s, periods } of stations.values())
      await db.$executeRaw`INSERT INTO "WeatherHistoryStation" VALUES (${id},${s.id},${s.name},${s.region},${s.latitude},${s.longitude},${JSON.stringify(periods)}::jsonb)`;
    await db.weatherHistoryBuild.create({
      data: {
        id,
        start: "2025-01-01",
        end: "2026-10-14",
        metadata: {
          stations: stations.size,
          rows: chunks.reduce((n, c) => n + c.rows.length, 0),
        },
      },
    });
    await db.$executeRaw`INSERT INTO "AppMetadata" (key,value,"updatedAt") VALUES ('weather-history-local',${id},NOW()) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value,"updatedAt"=NOW()`;
    const pointerBefore = await db.appMetadata.findUniqueOrThrow({
      where: { key: "weather-history-local" },
    });
    const rowsBefore = await db.weatherHistoryDay.count({
      where: { buildId: id },
    });
    for (const day of ["2026-10-17", "2026-10-18"]) {
      const now = Date.parse(day + "T02:00:00Z");
      const end = new Date(now - 86400000).toISOString().slice(0, 10);
      const job = await db.jobRun.create({
        data: {
          jobKey: "fmi-weather-history",
          status: "running",
          requestedBy: "nightly-fixture",
          sourceMode: "live",
          claimToken: "fixture-claim",
          leaseUntil: new Date(Date.now() + 180000),
        },
      });
      const run = () =>
        refreshWeatherHistory(db, {
          now,
          job: { id: job.id, claim: "fixture-claim" },
          load: async (s, e) =>
            nightlyChunk(s, e, day === "2026-10-17" ? 242 : 241, e === end),
        });
      if (recentCount === 270) {
        await assert.rejects(run(), /WEATHER_COVERAGE_REGRESSION/);
        assert.equal(
          (await db.weatherHistoryBuild.findUniqueOrThrow({ where: { id } }))
            .end,
          "2026-10-14",
        );
        assert.deepEqual(
          await db.appMetadata.findUnique({
            where: { key: "weather-history-local" },
          }),
          pointerBefore,
        );
        assert.equal(
          await db.weatherHistoryDay.count({ where: { buildId: id } }),
          rowsBefore,
        );
      } else {
        assert.equal((await run()).end, end);
        assert.equal(
          (await run()).changed,
          0,
          "identical early-morning NaN rows are idempotent",
        );
        const latest = await db.weatherHistoryDay.findFirstOrThrow({
          where: { buildId: id, day: end },
        });
        assert.equal(latest.mean, null);
        assert.equal(latest.snow, -1);
        assert.equal(
          await db.weatherHistoryDay.count({
            where: { buildId: id, day: end },
          }),
          day === "2026-10-17" ? 242 : 241,
        );
        const station = await db.weatherHistoryStation.findUniqueOrThrow({
          where: {
            buildId_stationId: { buildId: id, stationId: "100000" },
          },
        });
        assert.equal(
          (station.periods as unknown[]).length,
          chunks.length,
          "unchanged locations do not append daily periods",
        );
      }
      await db.jobRun.update({
        where: { id: job.id },
        data: { status: "succeeded", claimToken: null },
      });
    }
  }
  await db.appMetadata.delete({ where: { key: "weather-history-local" } });
  console.log(
    "PASS import-shaped weather build: consecutive nights, disappearing stations, NaN end days, idempotence, coverage rollback",
  );
}
