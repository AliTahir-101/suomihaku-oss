// One local ingestion pass with automatic quality checkpoints; no recurring scheduler.
import { collectionCheckpoint } from "./ingestion-collection-check";
import { acquireIngestionPass } from "./ingestion-pass-lock";
import { spawn } from "node:child_process";
import { appendFile, writeFile, readFile, statfs } from "node:fs/promises";
import { loadLocalDatabase } from "./local-env";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { sources, sourceFor } from "../src/lib/brain/ingestion/policy";
import { sourcePageLimit } from "../src/lib/brain/source-storage-policy";
const local = loadLocalDatabase();
const collectionOnly = process.argv.includes("--collection-only");
const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DIRECT_DATABASE_URL!,
    max: 2,
  }),
});
const requested =
  process.argv[2]?.split(",") ?? sources.map((source) => source.id);
if (!requested.length || new Set(requested).size !== requested.length)
  throw Error("SOURCE_ORDER");
const orderedSources = requested.map(sourceFor);
// Local selection plus evidence validation are two bounded model steps.
const retrievalP95LimitMs = 15_000;
const started = Date.now(),
  id = new Date(started).toISOString().replace(/[:.]/g, "-");
const report = {
  startedAt: new Date(started).toISOString(),
  finishedAt: "",
  status: "running",
  phase: "starting",
  checks: [] as unknown[],
  pageLimit: sourcePageLimit(),
  retrievalP95LimitMs,
  mode: collectionOnly ? "collection-only; chat disabled; retrieval not certified" : "retrieval-gated",
  sourceOrder: orderedSources.map((source) => source.id),
  batches: 0,
  processed: 0,
  indexed: 0,
  sourceStops: {} as Record<string, string>,
};
let active: string | undefined;
let release: (() => Promise<void>) | undefined;
const stop = new AbortController();
process.on("SIGINT", () => stop.abort(Error("LOCAL_PASS_STOPPED")));
process.on("SIGTERM", () => stop.abort(Error("LOCAL_PASS_STOPPED")));
async function run(script: string, args: string[] = []) {
  stop.signal.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ["--conditions=react-server", "--import", "tsx", script, ...args],
      {
        cwd: process.cwd(),
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
        env: {
          ...process.env,
          BRAIN_CHAT_PROVIDER: "ollama",
          BRAIN_REMOTE_EMBEDDINGS_ENABLED: "false",
        },
      },
    );
    // Never publish secrets: these reviewed scripts print only public URLs and counters.
    child.stdout.pipe(process.stdout);
    child.stderr.pipe(process.stderr);
    let failure: string | undefined;
    const cancel = () => {
      failure = "LOCAL_PASS_STOPPED";
      child.kill();
    };
    stop.signal.addEventListener("abort", cancel, { once: true });
    const timer = setTimeout(() => {
      failure = "FULL_PASS_TIMEOUT";
      child.kill();
    }, 45 * 60000);
    child.on("error", (e) => {
      clearTimeout(timer);
      stop.signal.removeEventListener("abort", cancel);
      reject(e);
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      stop.signal.removeEventListener("abort", cancel);
      if (code === 0 && !failure) resolve();
      else reject(Error(failure ?? "CHILD_PROCESS_FAILED"));
    });
  });
}
async function quality() {
  if (collectionOnly) {
    report.phase = "checking collection safety";
    report.checks.push(await collectionCheckpoint(db));
    return;
  }
  const failures: string[] = [];
  for (const kind of ["retrieval", "negative", "followup"]) {
    report.phase = "checking " + kind;
    const runId = id + "-" + report.batches + "-" + kind;
    await writeFile(
      "artifacts/ingestion-full-latest.json",
      JSON.stringify(report, null, 2),
    );
    let failed = false;
    try {
      await run("scripts/brain-ingest-check.ts", [kind, runId]);
    } catch {
      failed = true;
    }
    stop.signal.throwIfAborted();
    let result;
    try {
      result = JSON.parse(
        await readFile("artifacts/ingestion-check-" + runId + ".json", "utf8"),
      );
    } catch {
      throw Error("CHECK_REPORT_MISSING_" + kind);
    }
    if (result.runId !== runId || result.kind !== kind)
      throw Error("CHECK_REPORT_IDENTITY");
    report.checks.push(result);
    if (failed || result.status !== "passed")
      failures.push(
        kind.toUpperCase() + "_" + (result.failureCode || "CHECK_FAILED"),
      );
  }
  if (failures.length) throw Error(failures.join(";"));
}

try {
  release = await acquireIngestionPass(local.connectionString, () =>
    stop.abort(Error("PASS_LOCK_LOST")),
  );
  if (await db.brainIngestSource.count({ where: { enabled: true } }))
    throw Error("ACTIVE_SOURCE");
  await writeFile(
    "artifacts/ingestion-full-latest.json",
    JSON.stringify(report, null, 2),
  );
  // Verify this exact corpus and runtime before each additional expansion.
  await quality();
  expansion: for (const source of process.argv.includes("--check-only")
    ? []
    : orderedSources) {
    // Exhaust this source's currently eligible work before moving to the next.
    for (let round = 0; round < 40; round++) {
      stop.signal.throwIfAborted();
      if (report.batches >= 40 || Date.now() - started > 6 * 3600000) {
        report.status = "bounded pass complete; more work may remain";
        break expansion;
      }
      const pageLimit = sourcePageLimit();
      if (pageLimit !== null && (await db.brainWebSource.count()) >= pageLimit) {
        report.status = "storage checkpoint reached";
        break expansion;
      }
      const disk = await statfs(process.cwd());
      if (disk.bavail * disk.bsize < 5 * 1024 ** 3)
        throw Error("LOCAL_DISK_HEADROOM");
      report.phase = "ingesting " + source.id;
      active = source.id;
      await writeFile("artifacts/ingestion-full-latest.json", JSON.stringify(report, null, 2));
      const before = Date.now();
      let batchFailure: unknown;
      try {
        await run("scripts/brain-ingest-batch.ts", [source.id, "250"]);
      } catch (error) {
        batchFailure = error;
      }
      // Read the whole-batch report even on nonzero exit; partial saves still count.
      const { readdir } = await import("node:fs/promises");
      const name = (await readdir("artifacts"))
        .filter(
          (n) =>
            n.startsWith("ingestion-batch-" + source.id + "-") &&
            n.endsWith(".json"),
        )
        .sort()
        .at(-1)!;
      const b = JSON.parse(await readFile("artifacts/" + name, "utf8"));
      if (Date.parse(b.startedAt) < before - 1000)
        throw Error("BATCH_REPORT_MISSING");
      active = undefined;
      report.batches++;
      report.processed += b.processed;
      report.indexed += b.indexed;
      report.sourceStops[source.id] = b.stop;
      await appendFile(
        "artifacts/ingestion-full-events.jsonl",
        JSON.stringify({ at: new Date().toISOString(), ...b }) + "\n",
      );
      if (batchFailure) throw Error("BATCH_STOPPED_" + b.stop);
      await quality();
      if (b.stop === "no eligible work or storage cap") break;
      else if (
        /^(SOURCE_(INCOMPLETE|EXTRACTION_LIMIT|CHUNK_LIMIT|TABLE_COMPLEX|UNTRUSTED_TEXT)|WEB_BYTES|INGEST_HTTP_\d{3})$/.test(
          b.stop,
        )
      ) {
        // Preserve the requested source order: review a stalled source before
        // starting another one. Deferred individual pages remain visible in the queue.
        throw Error("SOURCE_REQUIRES_REVIEW_" + b.stop);
      } else if (b.stop !== "limit") throw Error("BATCH_STOPPED_" + b.stop);
      await writeFile(
        "artifacts/ingestion-full-latest.json",
        JSON.stringify(report, null, 2),
      );
    }
  }
  if (report.status === "running")
    report.status = process.argv.includes("--check-only")
      ? (collectionOnly ? "collection safety passed; retrieval not certified; no ingestion requested" : "quality checks passed; no ingestion requested")
      : "currently eligible pass complete; check deferred failures and source coverage";
} catch (e) {
  report.status = e instanceof Error ? e.message : "failed";
  process.exitCode = 1;
} finally {
  try {
    if (active)
      await db.brainIngestSource.update({
        where: { id: active },
        data: { enabled: false },
      });
    report.finishedAt = new Date().toISOString();
    await writeFile(
      "artifacts/ingestion-full-" + id + ".json",
      JSON.stringify(report, null, 2),
    );
    // A refused duplicate must never overwrite the active job's progress report.
    if (release)
      await writeFile(
        "artifacts/ingestion-full-latest.json",
        JSON.stringify(report, null, 2),
      );
    console.log(JSON.stringify(report));
  } finally {
    try {
      await db.$disconnect();
    } finally {
      await release?.();
    }
  }
}
