import { economyScopes } from "../src/lib/statistics/economy";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { loadLocalDatabase } from "./local-env";
import { importPopulation } from "../src/lib/statistics/import";
const target = loadLocalDatabase();
const args = process.argv.slice(2);
if (
  args.some(
    (a) =>
      ![
        ...economyScopes.map((s) => "--" + s),
        "--live",
        "--dry-run",
        "--municipalities",
        "--age",
        "--language",
        "--languages",
      ].includes(a),
  )
)
  throw new Error(
    "Use --live, --dry-run and one of --municipalities, --age or --language",
  );
if (
  args.filter((a) =>
    [
      ...economyScopes.map((s) => "--" + s),
      "--municipalities",
      "--age",
      "--language",
      "--languages",
    ].includes(a),
  ).length > 1
)
  throw Error("Choose one dataset scope");
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: target.connectionString, max: 2 }),
});
try {
  console.log(
    JSON.stringify(
      await importPopulation(db, {
        mode: args.includes("--live") ? "live" : "fixture",
        dryRun: args.includes("--dry-run"),
        scope:
          economyScopes.find((s) => args.includes("--" + s)) ??
          (args.includes("--languages")
            ? "languages"
            : args.includes("--age")
              ? "age"
              : args.includes("--language")
                ? "language"
                : args.includes("--municipalities")
                  ? "municipalities"
                  : "national"),
      }),
    ),
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : "IMPORT_FAILED");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
