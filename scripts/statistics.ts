import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { loadLocalDatabase } from "./local-env";
import { importPopulation } from "../src/lib/statistics/import";
const target = loadLocalDatabase();
const args = process.argv.slice(2);
if (args.some((a) => !["--live", "--dry-run"].includes(a)))
  throw new Error("Use --live and/or --dry-run only");
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: target.connectionString, max: 2 }),
});
try {
  console.log(
    JSON.stringify(
      await importPopulation(db, {
        mode: args.includes("--live") ? "live" : "fixture",
        dryRun: args.includes("--dry-run"),
      }),
    ),
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : "IMPORT_FAILED");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
