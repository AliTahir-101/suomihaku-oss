import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { setTimeout } from "node:timers/promises";
import { loadLocalDatabase } from "./local-env";
import { reportRefreshFailures } from "../src/lib/refresh-health";
import { runJobTick } from "../src/lib/jobs";
const target = loadLocalDatabase();
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: target.connectionString, max: 2 }),
});
let running = true;
process.on("SIGINT", () => {
  running = false;
});
process.on("SIGTERM", () => {
  running = false;
});
try {
  do {
    try {
      const processed = await runJobTick(db);
      await reportRefreshFailures(db, {
        recipient: process.env.REFRESH_ALERT_EMAIL,
        key:
          process.env.MAIL_MODE === "enginemailer"
            ? process.env.ENGINEMAILER_API_KEY
            : undefined,
      });
      if (processed)
        console.log("Job processed; inspect admin history for its result.");
    } catch {
      console.error("Job tick failed; queued work retained for inspection.");
      if (!process.argv.includes("--watch")) process.exitCode = 1;
    }
    if (!process.argv.includes("--watch") || !running) break;
    await setTimeout(5000);
  } while (running);
} finally {
  await db.$disconnect();
}
