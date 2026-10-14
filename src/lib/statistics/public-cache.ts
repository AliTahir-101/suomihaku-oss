import { cachedDirectory, type PublicCache } from "../ptv/public-cache";
// Reuse the bounded, failure-tolerant JSON primitive; statistics has a separate
// namespace and emits no directory telemetry. Only JSON-safe immutable rows belong here.
export async function cachedStatistics<T>(
  dimensions: unknown[],
  load: () => Promise<T>,
): Promise<T> {
  let cache: PublicCache | undefined;
  if (process.env.APP_ENV === "production" && typeof caches !== "undefined") {
    try {
      cache = await caches.open("suomihaku-statistics-v1");
    } catch {
      /* optional optimization */
    }
  }
  return cachedDirectory(
    cache,
    ["statistics-v1", ...dimensions],
    load,
    Date.now(),
    { namespace: "statistics" },
  );
}
