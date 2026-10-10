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
try {
  // Explicit complete mode remains bounded to 2,500 batches and a 24-hour capture.
  for (let i = 0; i < (args.includes("--complete") ? 2500 : 1); i++) {
    const result = await importNationalPtv(db, {
      mode: args.includes("--live") ? "live" : "fixture",
    });
    console.log(JSON.stringify(result));
    if (!result.pending) break;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "PTV_IMPORT_FAILED");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
