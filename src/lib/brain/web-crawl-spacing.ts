import "server-only";
import { withDatabase } from "../db";
import { readableUrl } from "./web-policy";
// Shared reservations survive parallel requests/restarts. Never shorten a site's delay.
export async function reserveCrawl(
  origin: string,
  delayMs: number,
  signal: AbortSignal,
  browserWindowMs: 0 | 12000 = 12000,
) {
  readableUrl(origin + "/");
  if (
    !Number.isFinite(delayMs) ||
    delayMs < 0 ||
    delayMs > 10000 ||
    ![0, 12000].includes(browserWindowMs)
  )
    throw Error("WEB_CRAWL_DELAY_TOO_LONG");
  signal.throwIfAborted();
  const wait = await withDatabase((db) =>
    db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(747290)`;
      const key = "brain-crawl:" + origin;
      const old = await tx.rateBucket.findUnique({ where: { key } });
      const now = Date.now();
      const start = Math.max(now + delayMs, old?.expires.getTime() ?? 0);
      if (start - now > 20000) throw Error("WEB_CRAWL_BUSY");
      // Static ingestion is sequential and needs no browser execution reservation.
      // Both paths still share origin spacing and honour the published delay.
      const expires = new Date(start + browserWindowMs + delayMs);
      await tx.rateBucket.upsert({
        where: { key },
        create: { key, count: 1, expires },
        update: { count: 1, expires },
      });
      return start - now;
    }),
  );
  await new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, wait);
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) abort();
  });
}
