import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { loadLocalDatabase } from "./local-env";
import { importPopulation } from "../src/lib/statistics/import";
import { originScopes, originYears } from "../src/lib/statistics/origins";
const target = loadLocalDatabase(),
  args = process.argv.slice(2);
if (
  args.some(
    (a) =>
      a !== "--live" &&
      !originScopes.includes(a as (typeof originScopes)[number]),
  )
)
  throw Error("Use --live and an optional origin scope");
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: target.connectionString, max: 2 }),
});
try {
  for (const scope of originScopes.filter(
    (s) =>
      args.length === 0 ||
      args.every((a) => a === "--live") ||
      args.includes(s),
  ))
    for (const year of originYears) {
      const result = await importPopulation(db, {
        scope,
        year,
        mode: args.includes("--live") ? "live" : "fixture",
      });
      console.log(JSON.stringify({ scope, year, ...result }));
    }
} catch (e) {
  console.error(e instanceof Error ? e.message : "IMPORT_FAILED");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
