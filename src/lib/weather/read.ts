import {
  type Place,
  type Snapshot,
  type Forecast,
  type Warnings,
  type WeatherResponse,
} from "./model";
import type { Coordinates } from "./location";
export { fetchXml } from "./upstream";
export function createReader<T>(
  load: () => Promise<T>,
  ttl: number,
  clock = Date.now,
) {
  let snapshot: Snapshot<T> = { data: null, checked: null, failed: false };
  let attempted: number | null = null,
    pending: Promise<Snapshot<T>> | null = null;
  return async (): Promise<Snapshot<T>> => {
    const now = clock();
    if (pending) return pending;
    if (
      attempted !== null &&
      now - attempted < (snapshot.failed ? 60_000 : ttl)
    )
      return snapshot;
    attempted = now;
    pending = (async () => {
      try {
        snapshot = { data: await load(), checked: clock(), failed: false };
      } catch {
        snapshot = { ...snapshot, failed: true };
      }
      return snapshot;
    })();
    try {
      return await pending;
    } finally {
      pending = null;
    }
  };
}
// Bounded local preview only: production requires shared coordination and privacy review.
export function createLocalFetchBudget(limit = 10, clock = Date.now) {
  let window = clock(),
    attempts = 0;
  return () => {
    const now = clock();
    if (now - window >= 60_000) {
      window = now;
      attempts = 0;
    }
    if (attempts >= limit) throw Error("LOCATION_BUDGET");
    attempts += 1;
  };
}

async function coordinated<T>(body: unknown): Promise<Snapshot<T>> {
  // Local adapter only. A production service binding must be reviewed before enablement.
  if (process.env.APP_ENV !== "local") {
    if (process.env.WEATHER_ENABLED !== "true") throw Error("WEATHER_DISABLED");
    try {
      const { getCloudflareContext } = await import("@opennextjs/cloudflare");
      const { env } = await getCloudflareContext({ async: true });
      const service = (
        env as unknown as {
          WEATHER_SERVICE?: { snapshot(input: unknown): Promise<Snapshot<T>> };
        }
      ).WEATHER_SERVICE;
      if (!service) throw Error("WEATHER_BINDING");
      return await service.snapshot(body);
    } catch {
      return { data: null, checked: null, failed: true };
    }
  }
  try {
    const response = await fetch("http://127.0.0.1:18792/snapshot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw Error("WEATHER_CACHE");
    return (await response.json()) as Snapshot<T>;
  } catch {
    return { data: null, checked: null, failed: true };
  }
}
export const readWarnings = () => coordinated<Warnings>({ kind: "warnings" });
export const readLocationForecast = (point: Coordinates) =>
  coordinated<Forecast>({ kind: "location", point });
export async function readWeather(place: Place): Promise<WeatherResponse> {
  const [forecast, warnings] = await Promise.all([
    coordinated<Forecast>({ kind: "place", place }),
    readWarnings(),
  ]);
  const { warningRegion } = await import("./regions");
  return {
    place,
    mode: "live",
    forecast,
    warnings,
    warningRegion: forecast.data ? warningRegion(forecast.data) : null,
  };
}
