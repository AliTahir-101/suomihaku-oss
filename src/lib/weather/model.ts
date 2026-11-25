import municipalities from "./places-2026.json" with { type: "json" };
import type { WarningRegion } from "./regions";
export const pilotPlaces: Record<
  string,
  { name: string; region: string; regionName: string }
> = {
  ...Object.fromEntries(
    municipalities.map((p) => [
      p.code,
      { name: p.name, region: "", regionName: "" },
    ]),
  ),
  helsinki: { name: "Helsinki", region: "FI-18", regionName: "Uusimaa" },
  jyvaskyla: { name: "Jyväskylä", region: "FI-08", regionName: "Keski-Suomi" },
  rovaniemi: { name: "Rovaniemi", region: "FI-10", regionName: "Lappi" },
} as const;
export type Place = keyof typeof pilotPlaces;
export const weatherPlaces = municipalities;
export type Forecast = {
  generated: string;
  latitude: number;
  longitude: number;
  points: {
    time: string;
    temperature: number | null;
    wind: number | null;
    symbol?: number | null;
    precipitation?: number | null;
  }[];
};
export type Warning = {
  id: string;
  sent: string;
  language: string;
  event: string;
  headline: string;
  description: string;
  severity: string;
  onset: string;
  expires: string;
  areas: string[];
  regions: string[];
};
export type Warnings = { published: string; items: Warning[] };
export type Snapshot<T> = {
  data: T | null;
  checked: number | null;
  failed: boolean;
};
export type WeatherResponse = {
  place: Place;
  mode: "live" | "demo";
  forecast: Snapshot<Forecast>;
  warnings: Snapshot<Warnings>;
  warningRegion?: WarningRegion | null;
};
export type Freshness = "fresh" | "stale" | "unavailable";
export function freshness(
  checked: number | null,
  now: number,
  fresh: number,
  max: number,
  failed = false,
): Freshness {
  if (checked === null || checked > now + 60_000 || now - checked > max)
    return "unavailable";
  return !failed && now - checked <= fresh ? "fresh" : "stale";
}
export function warningState(
  warnings: Snapshot<Warnings>,
  now: number,
): Freshness {
  if (
    !warnings.data ||
    !Number.isFinite(Date.parse(warnings.data.published)) ||
    Date.parse(warnings.data.published) > now + 60_000 ||
    now - Date.parse(warnings.data.published) > 24 * 3600_000
  )
    return "unavailable";
  return freshness(
    warnings.checked,
    now,
    5 * 60_000,
    30 * 60_000,
    warnings.failed,
  );
}
export function visibleWarnings(
  data: Warnings | null,
  region: string,
  locale: string,
  now: number,
) {
  const language =
    locale === "fi" ? "fi-FI" : locale === "sv" ? "sv-FI" : "en-GB";
  return (data?.items ?? [])
    .filter(
      (w) =>
        w.language === language &&
        w.regions.includes(region) &&
        Date.parse(w.expires) > now,
    )
    .sort((a, b) => Date.parse(a.onset) - Date.parse(b.onset));
}

// Include the forecast timestamp for the current hour; never relabel it an observation.
export function forecastWindow(points: Forecast["points"], now: number) {
  const start = Math.floor(now / 3600000) * 3600000;
  return points
    .filter(
      (p) =>
        Date.parse(p.time) >= start && Date.parse(p.time) <= now + 86400000,
    )
    .slice(0, 25);
}
export function forecastQueryWindow(now = Date.now()) {
  const start = Math.floor(now / 3600000) * 3600000;
  return {
    starttime: new Date(start).toISOString(),
    endtime: new Date(start + 25 * 3600000).toISOString(),
  };
}
export function weatherCondition(symbol?: number | null) {
  if (symbol == null)
    return { kind: "unknown", label: "Condition unavailable", night: false };
  const night = symbol >= 100,
    code = night ? symbol - 100 : symbol;
  const label =
    code === 1
      ? "Clear"
      : code === 2
        ? "Mostly clear"
        : code === 4
          ? "Partly cloudy"
          : code === 6
            ? "Mostly cloudy"
            : code === 7
              ? "Overcast"
              : code === 9
                ? "Fog"
                : code === 14
                  ? "Freezing drizzle"
                  : code === 17
                    ? "Freezing rain"
                    : code === 11
                      ? "Drizzle"
                      : [71, 74, 77].includes(code)
                        ? "Thundershowers"
                        : [21, 24, 27].includes(code)
                          ? "Rain showers"
                          : code >= 31 && code <= 39
                            ? "Rain"
                            : code >= 41 && code <= 49
                              ? "Sleet"
                              : code >= 51 && code <= 59
                                ? "Snowfall"
                                : [61, 64, 67].includes(code)
                                  ? "Hail"
                                  : "Condition unavailable";
  const kind =
    label === "Condition unavailable"
      ? "unknown"
      : code <= 2
        ? "clear"
        : code <= 7
          ? "cloud"
          : code === 9
            ? "fog"
            : code >= 51 && code <= 59
              ? "snow"
              : code >= 71
                ? "storm"
                : "rain";
  return { kind, label, night };
}
