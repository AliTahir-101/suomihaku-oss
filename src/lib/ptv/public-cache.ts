import type {
  DirectoryMeasurement,
  DirectoryBypass,
} from "./cache-measurement";
// Public JSON only: never pass HTML, cookies, sessions or account data here.
export const directoryCacheLimit = 1024 * 1024;
export const publicDataTtl = 86_400_000;
const ttl = publicDataTtl;
export type PublicCache = Pick<Cache, "match" | "put">;
async function boundedText(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw Error("Empty cache response");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > directoryCacheLimit) {
        await reader.cancel();
        throw Error("Cache response limit");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder().decode(bytes);
}
export async function publicDirectoryCache(): Promise<PublicCache | undefined> {
  if (process.env.APP_ENV !== "production" || typeof caches === "undefined")
    return;
  try {
    return await caches.open("suomihaku-public-directory-v2");
  } catch {
    return;
  }
}
async function readCachedDirectory<T>(
  cache: PublicCache | undefined,
  dimensions: unknown[],
  load: () => Promise<T>,
  now: number,
  measurement: DirectoryMeasurement,
  namespace: "directory" | "statistics",
): Promise<T> {
  if (!cache) return load();
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(dimensions)),
  );
  const key = new Request(
    `https://suomihaku.fi/__public-${namespace}-cache/v2/` +
      Array.from(new Uint8Array(hash), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join(""),
  );
  try {
    const hit = await cache.match(key);
    if (hit?.ok) {
      const entry = JSON.parse(await boundedText(hit));
      if (
        entry.schema === 1 &&
        Number.isSafeInteger(entry.createdAt) &&
        entry.createdAt <= now &&
        now - entry.createdAt < ttl &&
        entry.value &&
        typeof entry.value === "object"
      ) {
        measurement.outcome = "hit";
        return entry.value as T;
      }
      measurement.outcome =
        entry.schema === 1 &&
        Number.isSafeInteger(entry.createdAt) &&
        entry.createdAt <= now &&
        now - entry.createdAt >= ttl
          ? "expired"
          : "invalid";
    }
  } catch {
    measurement.outcome = "read_error";
  }
  const value = await load(); // Never cache thrown errors or missing publications.
  if (value) {
    const body = JSON.stringify({ schema: 1, createdAt: now, value });
    if (new TextEncoder().encode(body).length <= directoryCacheLimit) {
      try {
        await cache.put(
          key,
          new Response(body, {
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": `public, max-age=${ttl / 1000}`,
            },
          }),
        );
        measurement.write = "stored";
      } catch {
        measurement.write = "error";
      }
    } else {
      measurement.write = "oversized";
    }
  }
  return value;
}

export async function cachedDirectory<T>(
  cache: PublicCache | undefined,
  dimensions: unknown[],
  load: () => Promise<T>,
  now = Date.now(),
  options: {
    bypass?: DirectoryBypass;
    kind?: "directory" | "related";
    namespace?: "directory" | "statistics";
    report?: (event: DirectoryMeasurement) => void;
  } = {},
): Promise<T> {
  const started = performance.now();
  const measurement: DirectoryMeasurement = {
    event: "public_directory_cache",
    kind: options.kind ?? "directory",
    schema: 1,
    outcome: cache ? "miss" : "bypass",
    write: "not_attempted",
    bypass: cache
      ? "none"
      : options.bypass && options.bypass !== "none"
        ? options.bypass
        : "runtime_unavailable",
    readerFailed: false,
    durationMs: 0,
  };
  const reader = async () => {
    try {
      return await load();
    } catch (error) {
      measurement.readerFailed = true;
      throw error;
    }
  };
  try {
    return await readCachedDirectory(
      cache,
      dimensions,
      reader,
      now,
      measurement,
      options.namespace ?? "directory",
    );
  } finally {
    measurement.durationMs = Math.max(
      0,
      Math.round(performance.now() - started),
    );
    try {
      options.report?.(measurement);
    } catch {
      /* Telemetry must never fail a data read. */
    }
  }
}
