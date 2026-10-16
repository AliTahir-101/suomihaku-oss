export const weatherMetrics = [
  {
    code: "weather-mean",
    label: "Average temperature",
    unit: "°C",
    value: "mean",
    count: "temperatureDays",
  },
  {
    code: "weather-high",
    label: "Highest recorded temperature",
    unit: "°C",
    value: "maximum",
    count: "maximumDays",
  },
  {
    code: "weather-low",
    label: "Lowest recorded temperature",
    unit: "°C",
    value: "minimum",
    count: "minimumDays",
  },
  {
    code: "weather-rain",
    label: "Recorded precipitation",
    unit: "mm",
    value: "rain",
    count: "rainDays",
  },
  {
    code: "weather-frost",
    label: "Frost days",
    unit: "days",
    value: "frostDays",
    count: "minimumDays",
  },
] as const;
export type WeatherAnnualRow = {
  region: string;
  stationId: string;
  name: string;
  period: string;
  mean: number | null;
  minimum: number | null;
  maximum: number | null;
  rain: number | null;
  frostDays: number;
  temperatureDays: number;
  minimumDays: number;
  maximumDays: number;
  rainDays: number;
  traceDays: number;
};
export function weatherWindow(year: string, end: string) {
  if (
    !/^202[456]$/.test(year) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(end) ||
    year > end.slice(0, 4)
  )
    return null;
  const until = year === end.slice(0, 4) ? end : year + "-12-31";
  const previous = String(Number(year) - 1);
  let priorEnd = previous + until.slice(4);
  if (until.endsWith("02-29")) priorEnd = previous + "-02-28";
  const days = (from: string, to: string) =>
    Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
  return {
    start: year + "-01-01",
    end: until,
    previousStart: previous + "-01-01",
    previousEnd: priorEnd,
    days: days(year + "-01-01", until),
    previousDays: days(previous + "-01-01", priorEnd),
  };
}
export function weatherCell(
  metric: (typeof weatherMetrics)[number],
  current: WeatherAnnualRow | undefined,
  previous: WeatherAnnualRow | undefined,
  days: number,
  previousDays: number,
) {
  const count = current?.[metric.count] ?? 0;
  const value = count > 0 ? (current?.[metric.value] ?? null) : null;
  const prior = previous?.[metric.value];
  const complete = count === days;
  const comparable =
    value !== null &&
    complete &&
    previous?.[metric.count] === previousDays &&
    prior != null &&
    current?.stationId === previous?.stationId &&
    !(metric.value === "rain" && (current?.traceDays || previous?.traceDays));
  return { value, count, complete, delta: comparable ? value - prior : null };
}
