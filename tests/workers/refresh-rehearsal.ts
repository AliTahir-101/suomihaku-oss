// Local rehearsal only; production has no wake-management HTTP endpoint.
import worker from "../../src/workers/refresh";
import { wakeKey } from "../../src/lib/refresh-wake";
export default {
  fetch: worker.fetch,
  async scheduled(event, env) {
    if (event.cron === "expire") {
      const now = Date.now();
      await env.REFRESH_WAKE.put(
        wakeKey,
        JSON.stringify({ checkedAt: now - 1000, nextCheckAt: now - 1 }),
      );
    }
    await worker.scheduled(event, env);
  },
} satisfies ExportedHandler<RefreshEnv>;
