import type { PrismaClient } from "@prisma/client";
import { historyRefreshPlan } from "./history-policy";
import { parseHistory, type HistoryChunk } from "./history-parse";
import { fetchXml } from "./upstream";
import { refreshDiagnostics } from "../refresh-diagnostics";
// Inspect fixed timeout signatures without propagating database/provider text.
export function weatherTransactionError(error: unknown): unknown {
  // Includes Prisma adapter metadata (originalCode nested under driver causes).
  const codes = refreshDiagnostics(error);
  if (codes.prismaCode === "P2028" || codes.sqlState === "57014")
    return Error("WEATHER_TX_TIMEOUT", { cause: error });
  const seen = new Set<unknown>();
  let current = error;
  for (
    let depth = 0;
    current && typeof current === "object" && depth < 5 && !seen.has(current);
    depth++
  ) {
    seen.add(current);
    const e = current as {
      code?: unknown;
      message?: unknown;
      meta?: { code?: unknown };
      cause?: unknown;
    };
    if (
      e.code === "P2028" ||
      e.code === "57014" ||
      e.meta?.code === "57014" ||
      (typeof e.message === "string" &&
        /transaction already closed|transaction[^.]*timed? ?out|statement timeout/i.test(
          e.message,
        ))
    )
      return Error("WEATHER_TX_TIMEOUT", { cause: error });
    current = e.cause;
  }
  return error;
}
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
  return db
    .$transaction(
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
        // One bounded read across both chunks; carry first-chunk period changes forward.
        const stationIds = [
          ...new Set(chunks.flatMap((c) => c.stations.map((s) => s.id))),
        ];
        const existingStations = await tx.weatherHistoryStation.findMany({
          where: { buildId: pointer.value, stationId: { in: stationIds } },
          select: {
            stationId: true,
            latitude: true,
            longitude: true,
            periods: true,
          },
          take: stationIds.length,
        });
        const stations = new Map(existingStations.map((s) => [s.stationId, s]));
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
          changed += await tx.$executeRaw`WITH received AS MATERIALIZED (
            SELECT x.station,x.day FROM jsonb_to_recordset(${keys}::jsonb) AS x(station text,day text)
          ) DELETE FROM "WeatherHistoryDay" d
          WHERE d."buildId"=${pointer.value} AND d.day BETWEEN ${c.start} AND ${c.end}
          AND NOT EXISTS (SELECT 1 FROM received x WHERE x.station=d."stationId" AND x.day=d.day)`;
          const stationWrites = [];
          for (const s of c.stations) {
            const old = stations.get(s.id);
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
            stations.set(s.id, {
              stationId: s.id,
              latitude: s.latitude,
              longitude: s.longitude,
              periods,
            });
            stationWrites.push({ ...s, periods });
          }
          await tx.$executeRaw`INSERT INTO "WeatherHistoryStation"
          ("buildId","stationId",name,region,latitude,longitude,periods)
          SELECT ${pointer.value},x.id,x.name,x.region,x.latitude,x.longitude,x.periods
          FROM jsonb_to_recordset(${JSON.stringify(stationWrites)}::jsonb)
            AS x(id text,name text,region text,latitude float8,longitude float8,periods jsonb)
          ON CONFLICT ("buildId","stationId") DO UPDATE SET name=EXCLUDED.name,
            region=EXCLUDED.region,latitude=EXCLUDED.latitude,longitude=EXCLUDED.longitude,periods=EXCLUDED.periods`;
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
    )
    .catch((error: unknown) => {
      throw weatherTransactionError(error);
    });
}
