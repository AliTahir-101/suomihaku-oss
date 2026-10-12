import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { runJobTick } from "../lib/jobs";
import { reportRefreshFailures } from "../lib/refresh-health";
export default {
  // No publicly callable import or database administration endpoint.
  fetch() {
    return new Response("Not found", { status: 404 });
  },
  async scheduled(_event, env) {
    if (env.REFRESH_ENABLED !== "true") return;
    const db = new PrismaClient({
      adapter: new PrismaPg({
        connectionString: env.REFRESH_DB.connectionString,
        max: 2,
        connectionTimeoutMillis: 5000,
        statement_timeout: 60000,
      }),
    });
    try {
      const processed = await runJobTick(db);
      await reportRefreshFailures(db, {
        recipient: env.REFRESH_ALERT_EMAIL,
        key: process.env.ENGINEMAILER_API_KEY,
      });
      console.log(JSON.stringify({ event: "refresh-tick", processed }));
    } finally {
      await db.$disconnect();
    }
  },
} satisfies ExportedHandler<RefreshEnv>;
