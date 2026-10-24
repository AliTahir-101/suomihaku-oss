import { loadLocalDatabase } from "./local-env";
import { spawn } from "node:child_process";
import { readFile, writeFile, statfs } from "node:fs/promises";
import pg from "pg";
const t = loadLocalDatabase();
if (
  process.env.BRAIN_CHAT_ENABLED !== "false" ||
  (process.env.BRAIN_EMBEDDING_PROVIDER ?? "ollama") !== "ollama"
)
  throw Error("LOCAL_DISABLED_CHAT_REQUIRED");
const lock = new pg.Client({ connectionString: t.connectionString });
await lock.connect();
const report = {
  startedAt: new Date().toISOString(),
  finishedAt: "",
  status: "running",
  batches: 0,
  indexed: 0,
  chunks: 0,
  held: 0,
  pending: 0,
};
let owned = false,
  lost = false;
lock.on("error", () => {
  lost = true;
});
try {
  owned = (await lock.query("SELECT pg_try_advisory_lock(747298) AS locked"))
    .rows[0].locked;
  if (!owned) throw Error("PTV_PASS_ALREADY_ACTIVE");
  const deadline = Date.now() + 3 * 60 * 60 * 1000;
  for (let batch = 0; batch < 200 && Date.now() < deadline; batch++) {
    if (lost) throw Error("PTV_PASS_LOCK_LOST");
    const disk = await statfs(".");
    if (disk.bavail * disk.bsize < 5 * 1024 ** 3)
      throw Error("PTV_DISK_RESERVE");
    const started = Date.now();
    const code = await new Promise<number | null>((resolve, reject) => {
      const child = spawn(
        process.execPath,
        [
          "--conditions=react-server",
          "--import",
          "tsx",
          "scripts/brain-ptv-index.ts",
          "--embed",
          "--limit=250",
        ],
        { stdio: "inherit", windowsHide: true },
      );
      child.on("error", reject);
      child.on("exit", resolve);
    });
    if (code !== 0) throw Error("PTV_BATCH_FAILED");
    const result = JSON.parse(
      await readFile("artifacts/ptv-index-latest.json", "utf8"),
    );
    if (Date.parse(result.startedAt) < started - 1000 || result.failures.length)
      throw Error("PTV_BATCH_REPORT_INVALID");
    report.batches++;
    report.indexed += result.indexed;
    report.chunks += result.chunks;
    report.pending = result.counts
      .filter((r: { status: string }) => r.status === "pending")
      .reduce((n: number, r: { documents: number }) => n + r.documents, 0);
    report.held = result.counts
      .filter((r: { status: string }) => r.status === "held")
      .reduce((n: number, r: { documents: number }) => n + r.documents, 0);
    await writeFile(
      "artifacts/ptv-index-pass-latest.json",
      JSON.stringify(report, null, 2),
    );
    if (!report.pending) {
      report.status = report.held
        ? "eligible-index-finished-with-holds"
        : "complete";
      break;
    }
    if (!result.indexed) throw Error("PTV_INDEX_NO_PROGRESS");
  }
  if (report.status === "running") report.status = "bounded-pass-finished";
} catch (e) {
  report.status = e instanceof Error ? e.message : "PTV_PASS_FAILED";
  throw e;
} finally {
  if (owned) {
    report.finishedAt = new Date().toISOString();
    await writeFile(
      "artifacts/ptv-index-pass-latest.json",
      JSON.stringify(report, null, 2),
    );
    console.log(JSON.stringify(report));
  }
  await lock.end();
}
