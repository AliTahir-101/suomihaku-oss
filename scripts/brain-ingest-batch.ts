import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { appendFile, writeFile, mkdir } from "node:fs/promises";
import { loadLocalDatabase } from "./local-env";
import { localIngestionDependencies } from "./ingestion-local-render";
import { runIngestionTick } from "../src/lib/brain/ingestion/runner";
import { sourceFor } from "../src/lib/brain/ingestion/policy";
const local = loadLocalDatabase();
const [source, amount = "50"] = process.argv.slice(2);
sourceFor(source);
const limit = Number(amount);
if (!Number.isInteger(limit) || limit < 1 || limit > 10000)
  throw Error("BATCH_LIMIT");
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: local.connectionString, max: 2 }),
});
let stop = false;
process.on("SIGINT", () => {
  stop = true;
});
process.on("SIGTERM", () => {
  stop = true;
});
let acquired = false;
const report = {
  source,
  startedAt: new Date().toISOString(),
  processed: 0,
  indexed: 0,
  errors: {} as Record<string, number>,
  finishedAt: "",
  stop: "limit",
};
let repeated = 0,
  last = "";
try {
  await mkdir("artifacts", { recursive: true });
  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(747295)`;
    if (await tx.brainIngestSource.count({ where: { enabled: true } }))
      throw Error("INGEST_BATCH_ALREADY_ACTIVE");
    await tx.brainIngestSource.update({
      where: { id: source },
      data: { enabled: true },
    });
  });
  acquired = true;
  const deps = await localIngestionDependencies();
  for (let i = 0; i < limit && !stop; i++) {
    const began = Date.now();
    const r = await runIngestionTick(db, deps);
    const code = "error" in r ? r.error : undefined;
    report.processed += r.processed;
    if ("indexed" in r && r.indexed) report.indexed++;
    if (code) report.errors[code] = (report.errors[code] ?? 0) + 1;
    repeated = code && code === last ? repeated + 1 : code ? 1 : 0;
    last = code ?? "";
    await appendFile(
      "artifacts/ingestion-batch-events.jsonl",
      JSON.stringify({
        source,
        at: new Date().toISOString(),
        ms: Date.now() - began,
        ...r,
      }) + "\n",
    );
    console.log(
      JSON.stringify({ attempt: i + 1, ...r, ms: Date.now() - began }),
    );
    if (!r.processed) {
      report.stop = "no eligible work or storage cap";
      break;
    }
    if (
      code === "BROWSER_MONTHLY_LIMIT" ||
      code === "BROWSER_BUDGET_UNVERIFIED" ||
      repeated >= 5
    ) {
      report.stop = code ?? "repeated failure";
      // A source that cannot progress must not silently advance the full run to
      // the next source. Keep the remaining queue visible for review.
      process.exitCode = 1;
      break;
    }
  }
  if (stop) report.stop = "interrupted";
} catch (error) {
  report.stop = "batch failed";
  throw error;
} finally {
  if (acquired)
    await db.brainIngestSource.update({
      where: { id: source },
      data: { enabled: false },
    });
  report.finishedAt = new Date().toISOString();
  await writeFile(
    `artifacts/ingestion-batch-${source}-${report.startedAt.replace(/[:.]/g, "-")}.json`,
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report));
  await db.$disconnect();
}
