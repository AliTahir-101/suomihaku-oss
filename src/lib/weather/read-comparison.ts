import { Prisma, type PrismaClient } from "@prisma/client";
import { cachedStatistics } from "@/lib/statistics/public-cache";
import places from "@/lib/weather/places-2026.json" with { type: "json" };
import { weatherWindow, type WeatherAnnualRow } from "./comparison";
export async function readWeatherComparison(
  db: PrismaClient,
  codes: string[],
  year: string,
) {
  if (
    codes.length < 2 ||
    codes.length > 4 ||
    new Set(codes).size !== codes.length ||
    codes.some((c) => !places.some((p) => p.code === c))
  )
    throw Error("WEATHER_COMPARISON_AREAS");
  if (!/^202[456]$/.test(year)) return null;
  return db.$transaction(
    async (db) => {
      const pointer = await db.appMetadata.findUnique({
        where: { key: "weather-history-local" },
        select: { value: true, updatedAt: true },
      });
      if (!pointer) return null;
      const build = await db.weatherHistoryBuild.findUnique({
        where: { id: pointer.value },
        select: { start: true, end: true },
      });
      if (!build || year < build.start.slice(0, 4)) return null;
      const window = weatherWindow(year, build.end);
      if (!window) return null;
      const regions = codes.map((c) => places.find((p) => p.code === c)!.name);
      const rows = await cachedStatistics(
        [
          "weather-annual-v1",
          pointer.value,
          pointer.updatedAt.toISOString(),
          year,
          [...codes].sort(),
        ],
        async () => {
          const result = await db.$queryRaw<WeatherAnnualRow[]>(Prisma.sql`
 WITH annual AS (
 SELECT s.region,s."stationId",s.name,substring(d.day,1,4) AS period,
 count(d.mean)::int AS "temperatureDays",avg(d.mean) AS mean,
 count(d.minimum)::int AS "minimumDays",min(d.minimum) AS minimum,
 count(d.maximum)::int AS "maximumDays",max(d.maximum) AS maximum,
 count(d.rain)::int AS "rainDays",sum(CASE WHEN d.rain=-1 THEN 0 ELSE d.rain END) AS rain,
 count(*) FILTER(WHERE d.rain=0)::int AS "traceDays",
 count(*) FILTER(WHERE d.minimum<0)::int AS "frostDays"
 FROM "WeatherHistoryStation" s JOIN "WeatherHistoryDay" d ON d."buildId"=s."buildId" AND d."stationId"=s."stationId"
 WHERE s."buildId"=${pointer.value} AND s.region IN (${Prisma.join(regions)})
 AND ((d.day>=${window.start} AND d.day<=${window.end}) OR (d.day>=${window.previousStart} AND d.day<=${window.previousEnd}))
 AND jsonb_array_length(s.periods)>0
 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(s.periods) p
 WHERE p->>'start'<=${window.end} AND p->>'end'>=${window.previousStart}
 AND (p->>'region' IS DISTINCT FROM s.region OR (p->>'latitude')::float8 IS DISTINCT FROM s.latitude OR (p->>'longitude')::float8 IS DISTINCT FROM s.longitude))
 GROUP BY s.region,s."stationId",s.name,substring(d.day,1,4)
 ), ranked AS (
 SELECT region,"stationId",row_number() OVER(PARTITION BY region ORDER BY "temperatureDays" DESC,"rainDays" DESC,"minimumDays" DESC,"stationId") AS rank
 FROM annual WHERE period=${year}
 )
 SELECT a.* FROM annual a JOIN ranked r USING(region,"stationId") WHERE r.rank=1 ORDER BY a.region,a.period LIMIT 9`);
          if (result.length > 8) throw Error("WEATHER_COMPARISON_BUDGET");
          return result;
        },
      );
      return {
        ...build,
        window,
        rows,
        revision: pointer.updatedAt.toISOString(),
        buildId: pointer.value,
      };
    },
    { isolationLevel: "RepeatableRead", timeout: 10000 },
  );
}
export type WeatherComparisonData = Awaited<
  ReturnType<typeof readWeatherComparison>
>;
