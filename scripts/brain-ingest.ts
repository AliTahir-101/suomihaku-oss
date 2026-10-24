import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { loadLocalDatabase } from "./local-env";
import {
  initializeIngestion,
  ingestionState,
} from "../src/lib/brain/ingestion/store";
import { runIngestionTick } from "../src/lib/brain/ingestion/runner";
import { MAX_BROWSER_MS, sourceFor } from "../src/lib/brain/ingestion/policy";
const target = loadLocalDatabase();
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: target.connectionString, max: 2 }),
});
const [command, ...args] = process.argv.slice(2);
try {
  if (command === "init") await initializeIngestion(db);
  else if (command === "status")
    console.log(JSON.stringify(await ingestionState(db), null, 2));
  else if (command === "enable" || command === "pause") {
    const source = sourceFor(args[0]);
    await db.brainIngestSource.update({
      where: { id: source.id },
      data: { enabled: command === "enable" },
    });
  } else if (command === "budget") {
    // Explicit cycle reconciliation, never an automatic unlimited monthly reset.
    const account = process.env.CLOUDFLARE_BROWSER_ACCOUNT_ID ?? "";
    const startsAt = new Date(args[0]),
      endsAt = new Date(args[1]),
      baselineMs = Number(args[2]);
    if (
      !/^[a-f0-9]{32}$/.test(account) ||
      !Number.isFinite(+startsAt) ||
      !Number.isFinite(+endsAt) ||
      +endsAt - +startsAt > 32 * 86400000 ||
      startsAt >= endsAt ||
      !Number.isSafeInteger(baselineMs) ||
      baselineMs < 0 ||
      baselineMs > MAX_BROWSER_MS
    )
      throw Error("BUDGET_ARGUMENTS");
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(747293)`;
      const id = account + ":" + startsAt.toISOString();
      const overlap = await tx.brainBrowserBudget.findFirst({
        where: {
          id: { startsWith: account + ":", not: id },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
        },
      });
      if (overlap) throw Error("BUDGET_OVERLAP");
      const old = await tx.brainBrowserBudget.findUnique({ where: { id } });
      if (old && (+old.endsAt !== +endsAt || baselineMs < old.baselineMs))
        throw Error("BUDGET_CANNOT_LOWER_USAGE");
      await tx.brainBrowserBudget.upsert({
        where: { id },
        create: { id, startsAt, endsAt, baselineMs, limitMs: MAX_BROWSER_MS },
        update: { baselineMs },
      });
    });
  } else if (command === "tick")
    console.log(JSON.stringify(await runIngestionTick(db)));
  else
    throw Error(
      "Use init, status, enable SOURCE, pause SOURCE, budget START END PRIOR_MS, or tick. All commands require a local database.",
    );
} finally {
  await db.$disconnect();
}
