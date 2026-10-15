import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { loadLocalDatabase } from "./local-env";
import { jobHistory } from "../src/lib/job-history";
import { jobKeys } from "../src/lib/jobs";
const args = process.argv.slice(2);
if (!(
  ["inventory", "history"].includes(args[0]) &&
  (args.length === 1 ||
    (args[0] === "history" && args.length === 2 && args[1] === "--apply"))
))
  throw Error("Use inventory or history [--apply]; local database only");
const target = loadLocalDatabase();
const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: target.connectionString,
    max: 1,
    statement_timeout: 5000,
  }),
});
try {
  if (args[0] === "history")
    console.log(
      JSON.stringify(await jobHistory(db, args[1] === "--apply"), null, 2),
    );
  else {
    const inventory = [];
    for (const key of jobKeys) {
      const schedule = await db.jobSchedule.findUnique({
        where: { key },
        select: {
          enabled: true,
          sourceMode: true,
          intervalHours: true,
          nextRunAt: true,
          revision: true,
        },
      });
      const latest = await db.jobRun.findFirst({
        where: { jobKey: key },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: {
          status: true,
          sourceMode: true,
          createdAt: true,
          finishedAt: true,
          errorCode: true,
        },
      });
      inventory.push({ key, registered: !!schedule, schedule, latest });
    }
    console.log(
      JSON.stringify(
        {
          environment: "local",
          observedAt: new Date().toISOString(),
          jobs: inventory,
        },
        null,
        2,
      ),
    );
  }
} catch {
  console.error(
    "Local job maintenance failed; inspect database availability and schema. No remote target is supported.",
  );
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
