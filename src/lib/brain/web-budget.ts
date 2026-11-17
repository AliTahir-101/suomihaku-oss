import "server-only";
import { withDatabase } from "../db";
export async function reserveWebSearch(kind: "search" | "browser" = "search") {
  if (process.env.APP_ENV !== "local") throw Error("WEB_LOCAL_ONLY");
  const delay = await withDatabase((db) =>
    db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(747289)`;
      const now = new Date();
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
      // Local development has no usage caps. Only the 1.2s provider pacing
      // above remains, to avoid provider rate-limit errors.
      return delay;
    }),
  );
  if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
}
