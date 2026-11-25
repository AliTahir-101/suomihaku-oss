import { compilePopulationPlan, populationFields } from "./sql-plan";
import type { Client } from "pg";
import { brainCatalogue } from "./catalogue";
import places from "../weather/places-2026.json" with { type: "json" };
import {
  comparisonValue,
  type ComparisonSnapshot,
} from "../statistics/comparison";
import { area } from "../statistics/catalogue";
import {
  weatherWindow,
  weatherCell,
  weatherMetrics,
  type WeatherAnnualRow,
} from "../weather/comparison";

export { validateTool } from "./tool-contract";
export type { ToolInput } from "./tool-contract";
import { validateTool } from "./tool-contract";
export async function executeBrainTool(
  db: Pick<Client, "query">,
  name: unknown,
  raw: unknown,
) {
  const call = validateTool(name, raw);
  const { areas } = call.input;
  let { year } = call.input;
  const context = brainCatalogue.tools[call.name];
  if (call.name === "compare_population") {
    if (year === "latest") {
      // Resolve within the caller's read-only snapshot, never from the model's clock.
      // One shared period keeps comparisons honest when a selected area has no row.
      const latest = await db.query(
        `SELECT max(period) AS year FROM brain.population WHERE area_code=ANY($1::text[]) AND classification=$2 AND period ~ '^20[0-9]{2}$' AND period >= '2020' AND period <= $3 LIMIT 1`,
        [areas, area, String(new Date().getUTCFullYear())],
      );
      const resolved = latest.rows[0]?.year;
      if (resolved != null) {
        year = validateTool("compare_population", { areas, year: resolved })
          .input.year;
        if (year === "latest") throw Error("INCOMPATIBLE_DATA");
      }
    }
    const compiled =
      year === "latest"
        ? null
        : compilePopulationPlan({
            view: "population",
            areas,
            years: [year, String(Number(year) - 1)],
            fields: populationFields,
          });
    const result = compiled
      ? await db.query(compiled.text, compiled.values)
      : { rows: [] };
    if (result.rows.length > 8) throw Error("READ_BUDGET");
    if (
      result.rows.some((r) => r.classification !== area) ||
      new Set(result.rows.map((r) => r.version_id)).size > 1
    )
      throw Error("INCOMPATIBLE_DATA");
    const snapshot: ComparisonSnapshot = {
      kind: "municipalities",
      versionId: result.rows[0]?.version_id ?? "",
      sourceMode: "live",
      classification: area,
      sourceUpdatedAt: "",
      retrievedAt: "",
      rows: result.rows.map((r) => ({
        areaCode: r.area_code,
        period: r.period,
        measureCode: "vaerak-vaesto",
        value: r.value,
        status: r.status,
      })),
    };
    return {
      tool: "compare_population" as const,
      catalogueVersion: brainCatalogue.version,
      context,
      selection: { areas, year },
      source: result.rows[0]
        ? {
            version: result.rows[0].version_id,
            updatedAt: result.rows[0].source_updated_at,
            retrievedAt: result.rows[0].retrieved_at,
          }
        : null,
      rows: areas.map((code) => ({
        area: code,
        population: comparisonValue(snapshot, code, year, "vaerak-vaesto"),
        netChange: comparisonValue(snapshot, code, year, "net-change"),
        growth: comparisonValue(snapshot, code, year, "growth"),
      })),
    };
  }
  const publication = await db.query(
    `SELECT build_id, start_day, end_day, published_at FROM brain.weather_publication LIMIT 2`,
  );
  if (publication.rows.length > 1) throw Error("INCOMPATIBLE_DATA");
  const build = publication.rows[0];
  const window = build && weatherWindow(year, build.end_day);
  if (!window || year < build.start_day.slice(0, 4))
    return {
      tool: "compare_weather" as const,
      context,
      selection: call.input,
      status: "unavailable",
      rows: [],
    };
  const regions = areas.map(
    (code) => places.find((p) => p.code === code)!.name,
  );
  const result = await db.query(
    `WITH annual AS (
 SELECT region,station_id AS "stationId",name,substring(day,1,4) AS period,
 count(mean)::int AS "temperatureDays",avg(mean) AS mean,
 count(minimum)::int AS "minimumDays",min(minimum) AS minimum,
 count(maximum)::int AS "maximumDays",max(maximum) AS maximum,
 count(rain)::int AS "rainDays",sum(CASE WHEN rain=-1 THEN 0 ELSE rain END) AS rain,
 count(*) FILTER(WHERE rain=0)::int AS "traceDays",count(*) FILTER(WHERE minimum<0)::int AS "frostDays"
 FROM brain.weather_days WHERE build_id=$1 AND region=ANY($2::text[])
 AND ((day >= $3 AND day <= $4) OR (day >= $5 AND day <= $6))
 AND jsonb_array_length(periods)>0 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(periods) p WHERE p->>'start'<=$4 AND p->>'end'>=$5 AND (p->>'region' IS DISTINCT FROM region OR (p->>'latitude')::float8 IS DISTINCT FROM latitude OR (p->>'longitude')::float8 IS DISTINCT FROM longitude))
 GROUP BY region,station_id,name,substring(day,1,4)
 ), ranked AS (SELECT region,"stationId",row_number() OVER(PARTITION BY region ORDER BY "temperatureDays" DESC,"rainDays" DESC,"minimumDays" DESC,"stationId") AS rank FROM annual WHERE period=$7)
 SELECT a.* FROM annual a JOIN ranked r USING(region,"stationId") WHERE r.rank=1 ORDER BY region,period LIMIT 9`,
    [
      build.build_id,
      regions,
      window.start,
      window.end,
      window.previousStart,
      window.previousEnd,
      year,
    ],
  );
  if (result.rows.length > 8) throw Error("READ_BUDGET");
  const rows = result.rows as WeatherAnnualRow[];
  return {
    tool: "compare_weather" as const,
    catalogueVersion: brainCatalogue.version,
    context,
    selection: call.input,
    source: build,
    window,
    rows: areas.map((code, i) => {
      const current = rows.find(
        (r) => r.region === regions[i] && r.period === year,
      );
      const previous = rows.find(
        (r) => r.region === regions[i] && r.period === String(Number(year) - 1),
      );
      return {
        area: code,
        station: current ? { id: current.stationId, name: current.name } : null,
        metrics: weatherMetrics.map((metric) => ({
          code: metric.code,
          unit: metric.unit,
          ...weatherCell(
            metric,
            current,
            previous,
            window.days,
            window.previousDays,
          ),
          traceDays:
            metric.value === "rain" ? (current?.traceDays ?? 0) : undefined,
        })),
      };
    }),
  };
}
