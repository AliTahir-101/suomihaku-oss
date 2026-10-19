# Weather history catalogue for future read-only AI tools

Status: weather data is deployed; the Brain tools remain local-only. The current history comparison supports 2024–2026 where the published build provides coverage. Earlier local verification below is historical evidence, not the current coverage inventory. Source FMI daily observations, CC BY 4.0. Imported observations are distinct from model forecasts. Do not answer future seasonal conditions as facts from these records.

## Tables and relationships

- WeatherHistoryBuild: immutable capture identity, requested start/end, source batch hashes/retrieval times and coverage metadata. AppMetadata key weather-history-local points to the complete published build. Never query all builds together.
- WeatherHistoryStation: station ID, source name/region, latest coordinates and per-chunk metadata periods. Join on BOTH buildId and stationId. Coordinates and name may change; inspect periods before suggesting continuous series or distance for older observations. Source region is a label, not a verified municipality boundary join.
- WeatherHistoryDay: one row per build/station/source day, with nullable mean/minimum/maximum (Celsius), rain (mm), snow (cm). Day is source-reported YYYY-MM-DD, not a browser-local date. Primary key supports bounded station/date reads.

Missing means null. Rain -1 means no rainfall; 0 means trace below 0.1 mm. Snow -1 means no snow; 0 means snow absent at station but present nearby. Preserve source fields. Normalizing rain -1 to zero is acceptable for numerical totals, but trace days must be counted and totals labelled lower bounds. Do not count missing days as dry or snow-free. Snow depth is not snowfall amount. There is no sunshine, humidity or daily wind series in this capture.

## Tested query shape

The local history endpoint implements this bounded SQL shape with parameters, never interpolated user SQL:

```sql
SELECT substring(day,1,7) AS month,
       count(mean) AS available_temperature_days,
       avg(mean) AS mean_temperature_c,
       min(minimum) AS lowest_recorded_c,
       max(maximum) AS highest_recorded_c,
       count(rain) AS available_rain_days,
       sum(CASE WHEN rain=-1 THEN 0 ELSE rain END) AS rainfall_lower_bound_mm,
       count(*) FILTER (WHERE rain=0) AS trace_rain_days,
       count(snow) AS available_snow_days,
       max(CASE WHEN snow=-1 THEN 0 ELSE snow END) AS max_snow_cm
FROM "WeatherHistoryDay"
WHERE "buildId"=$1 AND "stationId"=$2 AND day >= $3 AND day <= $4
GROUP BY substring(day,1,7)
ORDER BY month LIMIT 12;
```

Validate a maximum one-year range and a published build in the tool wrapper. Compare available days against calendar days; October 2026 is a partial month in the current snapshot. Report source/station, requested and available period and completeness alongside every answer.

## User questions this supports

- What was January 2025 like near this area? Show recorded monthly temperature with coverage and station attribution.
- How did the same month differ in 2025 and 2026? Compare only compatible station periods, and disclose partial months.
- How many recorded days had a minimum below 0 C or maximum above 25 C? Count against non-null minimum/maximum days, not all calendar days. These thresholds are explicit indicators, not a new official season classification.
- What were rents and weather like there? Join conceptually through an approved municipality/station mapping; retain separate housing quarter/flat-size definition and weather source period. Never imply the station represents the entire municipality or that weather causes rent differences.

Do not label two years as normal climate, infer future-year weather, interpolate missing months, or assert exact season onset from a lone snow reading. Multi-year normals, gridded area averages and reviewed station-to-municipality mapping remain future work. Use deterministic SQL for calculations; an AI only explains cited outputs.

## Local verification

Monthly API output was independently reconciled against captured raw daily rows for Helsinki Kaisaniemi, Jyväskylä airport AWOS and Rovaniemi railway station across all 22 captured months (66 station-months). Mean temperature, rainfall lower bounds, trace counts and field-specific valid-day counts matched. This verifies those sample aggregates, not future station representativeness or meteorological accuracy.

## Controlled Brain tools

See [Brain foundation](BRAIN_FOUNDATION.md) for the local restricted-role rehearsal and versioned tool context. Definitions are returned with tool results. No deployed AI agent or paid AI calls.
