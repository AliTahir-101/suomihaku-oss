// Public JSON only: never pass HTML, cookies, sessions or account data here.
export const directoryCacheLimit = 1024 * 1024;
const ttl = 300_000;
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
    return await caches.open("suomihaku-public-directory-v1");
  } catch {
    return;
  }
}
export async function cachedDirectory<T>(
  cache: PublicCache | undefined,
  dimensions: unknown[],
  load: () => Promise<T>,
  now = Date.now(),
): Promise<T> {
  if (!cache) return load();
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(dimensions)),
  );
  const key = new Request(
    "https://suomihaku.fi/__public-directory-cache/v1/" +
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
      )
        return entry.value as T;
    }
  } catch {
    /* Cache faults must not make the public directory unavailable. */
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
              "Cache-Control": "public, max-age=300",
            },
          }),
        );
      } catch {
        /* Safe database fallback on the next request. */
      }
    }
  }
  return value;
}
