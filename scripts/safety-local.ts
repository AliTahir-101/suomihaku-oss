import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { loadLocalDatabase } from "./local-env";
import { importPopulation } from "../src/lib/statistics/import";
import { safetyScopes } from "../src/lib/statistics/safety";
const target = loadLocalDatabase();
if (process.argv.slice(2).some((a) => a !== "--dry-run"))
  throw Error("Use --dry-run or no arguments; local database only");
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: target.connectionString, max: 2 }),
});
try {
  for (const scope of safetyScopes)
    console.log(
      JSON.stringify({
        scope,
        ...(await importPopulation(db, {
          scope,
          mode: "live",
          dryRun: process.argv.includes("--dry-run"),
        })),
      }),
    );
} finally {
  await db.$disconnect();
}
