// Always writes a fresh outcome, even when a quality script throws before its report.
import { writeFile, readFile, stat, mkdir } from "node:fs/promises";
import {
  databaseFailureCode,
  checkpointDataPath,
} from "./ingestion-check-runtime";
const checks = {
  retrieval: {
    script: "./brain-ingest-review.ts",
    file: "artifacts/ingestion-retrieval-review.json",
  },
  negative: {
    script: "./brain-ingest-negative-review.ts",
    file: "artifacts/ingestion-negative-review.json",
  },
  followup: {
    script: "./brain-ingest-followup-review.ts",
    file: "artifacts/ingestion-followup-review.json",
  },
};
const kind = process.argv[2] as keyof typeof checks,
  runId = process.argv[3];
if (!Object.hasOwn(checks, kind) || !/^[a-zA-Z0-9_-]{1,100}$/.test(runId ?? ""))
  throw Error("CHECK_ARGUMENTS");
process.env.BRAIN_INGEST_CHECK_ID = runId;
const dataFile = checkpointDataPath(kind);
const began = Date.now();
const report = {
  runId,
  kind,
  startedAt: new Date(began).toISOString(),
  finishedAt: "",
  status: "running",
  passed: 0,
  total: 0,
  failureCode: "",
};
try {
  await import(checks[kind].script);
  if ((await stat(dataFile)).mtimeMs < began - 1000)
    throw Error("CHECK_REPORT_STALE");
  const data = JSON.parse(await readFile(dataFile, "utf8"));
  const rows = kind === "retrieval" ? data.results : data;
  const expected = { retrieval: 24, negative: 4, followup: 12 }[kind];
  if (!Array.isArray(rows) || rows.length !== expected)
    throw Error("CHECK_REPORT_INCOMPLETE");
  report.total = rows.length;
  report.passed = rows.filter((r: { pass: boolean }) => r.pass === true).length;
  if (report.passed !== report.total)
    throw Error("EVIDENCE_OR_FOLLOWUP_FAILURE");
  if (
    kind === "retrieval" &&
    (!Number.isFinite(data.p95ms) ||
      data.p95ms > 15000 ||
      !Array.isArray(data.missingChunks) ||
      data.missingChunks.length !== 1 ||
      data.missingChunks[0].pages !== 0)
  )
    throw Error("LATENCY_OR_STORAGE_FAILURE");
  if (process.exitCode && process.exitCode !== 0)
    throw Error("CHECK_SCRIPT_FAILED");
  report.status = "passed";
} catch (error) {
  // Never serialize raw database/provider errors: they can contain connection details.
  const dbCode = databaseFailureCode(error);
  const message = error instanceof Error ? error.message : "";
  report.failureCode = dbCode
    ? "DATABASE_" + dbCode
    : /^[A-Z][A-Z0-9_]{1,100}$/.test(message)
      ? message
      : "CHECK_EXECUTION_FAILED";
  report.status = "failed";
  process.exitCode = 1;
} finally {
  report.finishedAt = new Date().toISOString();
  await mkdir("artifacts", { recursive: true });
  await writeFile(
    "artifacts/ingestion-check-" + runId + ".json",
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report));
}
