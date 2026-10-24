import { writeFile, mkdir } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
export function databaseFailureCode(error: unknown): string | undefined {
  const seen = new Set<unknown>();
  const visit = (value: unknown, depth: number): string | undefined => {
    if (!value || typeof value !== "object" || depth > 6 || seen.has(value))
      return;
    seen.add(value);
    const r = value as Record<string, unknown>;
    for (const key of ["code", "originalCode"]) {
      if (["57014", "40001"].includes(String(r[key]))) return String(r[key]);
    }
    for (const key of ["cause", "meta", "driverAdapterError"]) {
      const code = visit(r[key], depth + 1);
      if (code) return code;
    }
  };
  return visit(error, 0);
}
export function checkpointReads() {
  const recoveries: { caseId: string; code: string; at: string }[] = [];
  let used = false;
  return {
    recoveries,
    async run<T>(
      caseId: string,
      signal: AbortSignal,
      read: () => Promise<T>,
    ): Promise<T> {
      signal.throwIfAborted();
      try {
        return await read();
      } catch (error) {
        const code = databaseFailureCode(error);
        // Never retry model judgements, failed assertions, source policy, or a spent deadline.
        if (!code || used || signal.aborted) throw error;
        used = true;
        const record = { caseId, code, at: new Date().toISOString() };
        recoveries.push(record);
        console.log(JSON.stringify({ checkpointReadRetry: record }));
        await delay(150, undefined, { signal });
        return read();
      }
    },
  };
}

export type CheckKind = "retrieval" | "negative" | "followup";
export function checkpointDataPath(kind: CheckKind) {
  const id = process.env.BRAIN_INGEST_CHECK_ID;
  if (id && !/^[a-zA-Z0-9_-]{1,100}$/.test(id)) throw Error("CHECK_ID_INVALID");
  return id
    ? "artifacts/ingestion-data-" + id + ".json"
    : "artifacts/ingestion-" + kind + "-review.json";
}
export async function saveCheckpointData(kind: CheckKind, data: unknown) {
  await mkdir("artifacts", { recursive: true });
  const json = JSON.stringify(data, null, 2);
  await writeFile(checkpointDataPath(kind), json);
  // Human-readable latest view is not the parent runner's source of truth.
  if (process.env.BRAIN_INGEST_CHECK_ID)
    await writeFile("artifacts/ingestion-" + kind + "-review.json", json);
}
