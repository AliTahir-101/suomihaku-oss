import type { PrismaClient } from "@prisma/client";
import { historyRefreshPlan } from "./history-policy";
import { parseHistory, type HistoryChunk } from "./history-parse";
import { fetchXml } from "./upstream";
export const weatherHistoryJob = "fmi-weather-history";
async function capture(start: string, end: string) {
  const url = new URL("https://opendata.fmi.fi/wfs");
  url.search = new URLSearchParams({
    service: "WFS",
    version: "2.0.0",
    request: "getFeature",
    storedquery_id: "fmi::observations::weather::daily::multipointcoverage",
    bbox: "19,59,32,71",
    starttime: start + "T00:00:00Z",
    endtime: end + "T23:59:59Z",
    parameters: "tday,tmin,tmax,rrday,snow",
  }).toString();
  return parseHistory(await fetchXml(url, 4000000, 45000), start, end);
}
export async function refreshWeatherHistory(
  db: PrismaClient,
  options: {
    now?: number;
    load?: (start: string, end: string) => Promise<HistoryChunk>;
    job?: { id: string; claim: string };
  } = {},
) {
  const now = options.now ?? Date.now(),
    plan = historyRefreshPlan(now);
  const pointer = await db.appMetadata.findUnique({
    where: { key: "weather-history-local" },
  });
  if (!pointer) throw Error("WEATHER_INITIAL_IMPORT_REQUIRED");
  const build = await db.weatherHistoryBuild.findUnique({
    where: { id: pointer.value },
  });
  if (!build || build.end < plan.correctionStart || build.end > plan.end)
    throw Error("WEATHER_CATCHUP_REQUIRED");
  const chunks: HistoryChunk[] = [];
  // Sequential, bounded requests; no open DB transaction while waiting for FMI.
  for (const range of plan.requests)
    chunks.push(await (options.load ?? capture)(range.start, range.end));
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i],
      expected = plan.requests[i];
    if (
      !c.rows.some((r) => r.day === c.end) ||
      c.start !== expected.start ||
      c.end !== expected.end ||
      !c.rows.length ||
      c.rows.length > 20000 ||
      c.stations.length > 500 ||
      new Set(c.rows.map((r) => r.station + r.day)).size !== c.rows.length ||
      c.rows.some(
        (r) =>
          r.day < c.start ||
          r.day > c.end ||
          !c.stations.some((s) => s.id === r.station),
      )
    )
      throw Error("WEATHER_CHUNK");
  }
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(78224631)`;
      if (options.job) {
        const active = await tx.jobRun.count({
          where: {
            id: options.job.id,
            claimToken: options.job.claim,
            status: "running",
            leaseUntil: { gt: new Date() },
          },
        });
        if (active !== 1) throw Error("WEATHER_LEASE");
      }
      const current = await tx.appMetadata.findUnique({
        where: { key: "weather-history-local" },
      });
      if (
        current?.value !== pointer.value ||
        current.updatedAt.getTime() !== pointer.updatedAt.getTime()
      )
        throw Error("WEATHER_PUBLICATION_CHANGED");
      let changed = 0;
      for (const c of chunks) {
        const overlapEnd = c.end < build.end ? c.end : build.end;
        const previousCount = await tx.weatherHistoryDay.count({
          where: {
            buildId: pointer.value,
            day: { gte: c.start, lte: overlapEnd },
          },
        });
        const receivedOverlap = c.rows.filter(
          (r) => r.day <= overlapEnd,
        ).length;
        if (previousCount > 0 && receivedOverlap < previousCount * 0.95)
          throw Error("WEATHER_COVERAGE_REGRESSION");
        for (let offset = 0; offset < c.rows.length; offset += 1000) {
          const json = JSON.stringify(c.rows.slice(offset, offset + 1000));
          changed +=
            await tx.$executeRaw`INSERT INTO "WeatherHistoryDay" SELECT ${pointer.value},x.station,x.day,x.mean,x.minimum,x.maximum,x.rain,x.snow FROM jsonb_to_recordset(${json}::jsonb) AS x(station text,day text,mean float8,minimum float8,maximum float8,rain float8,snow float8) ON CONFLICT ("buildId","stationId",day) DO UPDATE SET mean=EXCLUDED.mean,minimum=EXCLUDED.minimum,maximum=EXCLUDED.maximum,rain=EXCLUDED.rain,snow=EXCLUDED.snow WHERE ("WeatherHistoryDay".mean,"WeatherHistoryDay".minimum,"WeatherHistoryDay".maximum,"WeatherHistoryDay".rain,"WeatherHistoryDay".snow) IS DISTINCT FROM (EXCLUDED.mean,EXCLUDED.minimum,EXCLUDED.maximum,EXCLUDED.rain,EXCLUDED.snow)`;
        }
        // Source omissions remain explicit missing data rather than stale old facts.
        const keys = JSON.stringify(
          c.rows.map((r) => ({ station: r.station, day: r.day })),
        );
        changed +=
          await tx.$executeRaw`DELETE FROM "WeatherHistoryDay" d WHERE d."buildId"=${pointer.value} AND d.day BETWEEN ${c.start} AND ${c.end} AND NOT EXISTS (SELECT 1 FROM jsonb_to_recordset(${keys}::jsonb) AS x(station text,day text) WHERE x.station=d."stationId" AND x.day=d.day)`;
        for (const s of c.stations) {
          const old = await tx.weatherHistoryStation.findUnique({
            where: {
              buildId_stationId: { buildId: pointer.value, stationId: s.id },
            },
          });
          const periods = Array.isArray(old?.periods) ? old.periods : [];
          const last = periods.at(-1) as Record<string, unknown> | undefined;
          if (
            !old ||
            old.latitude !== s.latitude ||
            old.longitude !== s.longitude
          ) {
            if (periods.length >= 100)
              throw Error("WEATHER_STATION_HISTORY_LIMIT");
            periods.push({ start: c.start, end: c.end, ...s });
          } else if (last && typeof last.end === "string" && last.end < c.end)
            last.end = c.end;
          await tx.weatherHistoryStation.upsert({
            where: {
              buildId_stationId: { buildId: pointer.value, stationId: s.id },
            },
            create: {
              buildId: pointer.value,
              stationId: s.id,
              name: s.name,
              region: s.region,
              latitude: s.latitude,
              longitude: s.longitude,
              periods,
            },
            update: {
              name: s.name,
              region: s.region,
              latitude: s.latitude,
              longitude: s.longitude,
              periods,
            },
          });
        }
      }
      await tx.weatherHistoryBuild.update({
        where: { id: pointer.value },
        data: {
          end: plan.end,
          metadata: {
            ...(typeof build.metadata === "object" &&
            build.metadata &&
            !Array.isArray(build.metadata)
              ? build.metadata
              : {}),
            lastRefresh: new Date(now).toISOString(),
            correctionStart: plan.correctionStart,
            changed,
            source: "FMI daily observations; CC BY 4.0",
          },
        },
      });
      await tx.appMetadata.update({
        where: { key: "weather-history-local" },
        data: { updatedAt: new Date(now) },
      });
      return { changed, end: plan.end, requests: chunks.length };
    },
    { timeout: 60000 },
  );
}
