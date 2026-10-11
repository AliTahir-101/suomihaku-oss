import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { loadLocalDatabase } from "./local-env";
import { importNationalPtv } from "../src/lib/ptv/national-import";
const target = loadLocalDatabase(),
  args = process.argv.slice(2);
if (args.some((a) => !["--live", "--complete"].includes(a)))
  throw Error("Use --live and/or --complete");
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: target.connectionString, max: 2 }),
});
let stop = false;
process.on("SIGINT", () => {
  stop = true;
});
process.on("SIGTERM", () => {
  stop = true;
});
try {
  let transientFailures = 0;
  let completed = false;
  // Explicit complete mode remains bounded to 2,500 batches and a 24-hour capture.
  for (let i = 0; i < (args.includes("--complete") ? 2500 : 1) && !stop; i++) {
    try {
      const result = await importNationalPtv(db, {
        mode: args.includes("--live") ? "live" : "fixture",
      });
      transientFailures = 0;
      console.log(JSON.stringify(result));
      if (!result.pending) {
        completed = true;
        break;
      }
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      if (
        !args.includes("--complete") ||
        ++transientFailures > 10 ||
        ![
          "PTV_BUSY",
          "PTV_DELTA_MOVED",
          "PTV_NETWORK",
          "PTV_RUN_BUDGET",
          "PTV_BYTE_BUDGET",
          "PTV_DEFERRED",
          "PTV_RETRY_EXHAUSTED",
        ].includes(code)
      )
        throw error;
      console.log(
        JSON.stringify({
          pending: true,
          retry: transientFailures,
          error: code,
        }),
      );
      if (!stop) await new Promise((resolve) => setTimeout(resolve, 30000));
    }
  }
  if (args.includes("--complete") && !completed && !stop)
    throw Error("PTV_COMPLETE_BUDGET_EXHAUSTED");
} catch (error) {
  console.error(error instanceof Error ? error.message : "PTV_IMPORT_FAILED");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
