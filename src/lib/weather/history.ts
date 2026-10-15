import { withDatabase } from "@/lib/db";
export async function readWeatherHistory(station: string | null, year: string) {
  if (
    !["2025", "2026"].includes(year) ||
    (station !== null && !/^\d{5,8}$/.test(station))
  )
    throw Error("HISTORY_INPUT");
  return withDatabase(async (client) => client.$transaction(async (db) => {
    const pointer = await db.appMetadata.findUnique({
      where: { key: "weather-history-local" },
    });
    if (!pointer) return { available: false };
    const build = await db.weatherHistoryBuild.findUnique({
      where: { id: pointer.value },
      select: { start: true, end: true },
    });
    if (!station) {
      const stations = await db.weatherHistoryStation.findMany({
        where: { buildId: pointer.value },
        select: {
          stationId: true,
          name: true,
          region: true,
          latitude: true,
          longitude: true,
        },
        orderBy: { name: "asc" },
        take: 501,
      });
      if (stations.length > 500) throw Error("STATION_CATALOGUE_LIMIT");
      return {
        available: true,
        start: build?.start,
        end: build?.end,
        stations,
      };
    }
    const selected = await db.weatherHistoryStation.findUnique({
      where: {
        buildId_stationId: { buildId: pointer.value, stationId: station },
      },
      select: { name: true, region: true, latitude: true, longitude: true },
    });
    const months = await db.$queryRaw<
      Array<{
        month: string;
        days: number;
        temperatureDays: number;
        mean: number | null;
        minimum: number | null;
        maximum: number | null;
        rainDays: number;
        rain: number | null;
        traceDays: number;
        snowDays: number;
        maxSnow: number | null;
        frostDays: number;
        hotDays: number;
      }>
    >`
   SELECT substring(day,1,7) AS month,count(*)::int AS days,count(mean)::int AS "temperatureDays",avg(mean) AS mean,min(minimum) AS minimum,max(maximum) AS maximum,count(rain)::int AS "rainDays",sum(CASE WHEN rain=-1 THEN 0 ELSE rain END) AS rain,count(*) FILTER(WHERE rain=0)::int AS "traceDays",count(snow)::int AS "snowDays",max(CASE WHEN snow=-1 THEN 0 ELSE snow END) AS "maxSnow",count(*) FILTER(WHERE minimum<0)::int AS "frostDays",count(*) FILTER(WHERE maximum>25)::int AS "hotDays" FROM "WeatherHistoryDay" WHERE "buildId"=${pointer.value} AND "stationId"=${station} AND day>=${year + "-01-01"} AND day<=${year + "-12-31"} GROUP BY substring(day,1,7) ORDER BY month LIMIT 12`;
    return {
      available: true,
      start: build?.start,
      end: build?.end,
      station: selected,
      months,
    };
  }, {isolationLevel:"RepeatableRead", timeout:10000}));
}
