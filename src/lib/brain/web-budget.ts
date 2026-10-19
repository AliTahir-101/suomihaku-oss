import "server-only";
import { withDatabase } from "../db";
import { resetTimes } from "./chat-limits";
export async function reserveWebSearch(kind: "search" | "browser" = "search") {
  if (process.env.APP_ENV !== "local") throw Error("WEB_LOCAL_ONLY");
  const delay = await withDatabase((db) =>
    db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(747289)`;
      const now = new Date(),
        resets = resetTimes(now);
      let delay = 0;
      if (kind === "search") {
        const key = "brain-web-search-spacing";
        const old = await tx.rateBucket.findUnique({ where: { key } });
        const start = Math.max(now.getTime(), old?.expires.getTime() ?? 0);
        delay = start - now.getTime();
        if (delay > 5000) throw Error("WEB_BUSY");
        const expires = new Date(start + 1200);
        await tx.rateBucket.upsert({
          where: { key },
          create: { key, count: 1, expires },
          update: { count: 1, expires },
        });
      }
      for (const [key, limit, expires] of [
        [`brain-web-${kind}-daily`, kind === "search" ? 20 : 60, resets.daily],
        [
          `brain-web-${kind}-monthly`,
          kind === "search" ? 100 : 300,
          resets.monthly,
        ],
      ] as const) {
        const old = await tx.rateBucket.findUnique({ where: { key } });
        const count = old && old.expires > now ? old.count : 0;
        if (count >= limit && process.env.BRAIN_WEB_DEV_UNCAPPED !== "true")
          throw Error("WEB_BUDGET");
        await tx.rateBucket.upsert({
          where: { key },
          create: { key, count: 1, expires },
          update: { count: count + 1, expires },
        });
      }
      return delay;
    }),
  );
  if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
}
