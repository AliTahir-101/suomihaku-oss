import { refreshDiagnostics } from "../refresh-diagnostics";

/** Consecutive transient national PTV failures a run may absorb
 * before it fails and enters the normal scheduled-retry path. Any committed
 * checkpoint progress resets the count. */
export const ptvDbTimeoutRequeues = 6;
export const ptvTransientRequeues = ptvDbTimeoutRequeues;

const transientPrismaCodes = new Set([
  "P2028",
  "P2024",
  "P1001",
  "P1002",
  "P1008",
  "P1017",
]);
const transientSqlStates = new Set(["57014"]);

/** Capacity, pool, driver and Hyperdrive phrases. Inspected only; never stored. */
const transientMessage =
  /transaction already closed|transaction api error|unable to start a transaction|transaction[^.]*timed? ?out|statement timeout|timed out fetching a new connection|connection pool timeout|can't reach database|cannot reach database|database server was reached but timed out|operations timed out|server has closed the connection|network connection lost|hyperdrive timeout|hyperdrive connection|connect timeout|connection timed out|connection reset|connection refused|econnreset|etimedout|econnrefused|unable to connect/i;

/**
 * Integrity and policy codes that discard a national PTV staging build.
 * Unknown and transient failures are intentionally absent so the checkpoint
 * stays resumable.
 */
export const ptvStagingFailureCodes = [
  "PTV_CHANGED_DURING_RUN",
  "PTV_DUPLICATE",
  "PTV_RECONCILIATION_EXHAUSTED",
  "PTV_CHANGE_WINDOW_LIMIT",
  "PTV_PAGINATION",
  "PTV_COUNT",
  "PTV_SCHEMA",
  "PTV_NAME",
  "PTV_ID",
  "PTV_AREA",
  "PTV_EMPTY",
  "PTV_REMOVAL_REVIEW",
] as const;

export function failsPtvStagingBuild(code: string) {
  return (ptvStagingFailureCodes as readonly string[]).includes(code);
}

/** Operational national-PTV codes that should requeue the same run. */
export function isPtvTransientErrorCode(code: string) {
  return /^(PTV_DB_TIMEOUT|PTV_IMPORT_FAILED|PTV_NETWORK|PTV_HTTP|PTV_BUSY|PROVIDER_BUSY|PTV_DEFERRED|PTV_RETRY_EXHAUSTED)$/.test(
    code,
  );
}

export function ptvTransientRetryCount(
  result: { ptvTransientRetries?: number; ptvDbTimeouts?: number } | null | undefined,
) {
  const value = Number(result?.ptvTransientRetries ?? result?.ptvDbTimeouts ?? 0);
  return Number.isInteger(value) && value >= 0 ? value : Number.NaN;
}

/**
 * True for an interactive-transaction or statement timeout (Prisma P2028,
 * PostgreSQL 57014), a connection-pool or reachability failure (P2024, P1001,
 * P1002, P1008, P1017), or a Hyperdrive/driver connection error described by
 * a fixed phrase. These are capacity signals, not data or integrity
 * failures: every earlier national-import checkpoint already committed, so the
 * staging build must be kept and resumed instead of discarded.
 * Only fixed codes and fixed phrases are inspected; no text is propagated.
 */
export function isPtvDbTimeout(error: unknown): boolean {
  const codes = refreshDiagnostics(error);
  if (codes.prismaCode && transientPrismaCodes.has(codes.prismaCode))
    return true;
  if (codes.sqlState && transientSqlStates.has(codes.sqlState)) return true;
  const seen = new Set<unknown>();
  let current = error;
  for (
    let depth = 0;
    current && typeof current === "object" && depth < 5 && !seen.has(current);
    depth++
  ) {
    seen.add(current);
    const e = current as {
      code?: unknown;
      message?: unknown;
      meta?: { code?: unknown; driverAdapterError?: unknown };
      cause?: unknown;
      driverAdapterError?: unknown;
      originalError?: unknown;
    };
    if (
      (typeof e.code === "string" &&
        (transientPrismaCodes.has(e.code) || transientSqlStates.has(e.code))) ||
      (typeof e.meta?.code === "string" &&
        (transientPrismaCodes.has(e.meta.code) ||
          transientSqlStates.has(e.meta.code))) ||
      (typeof e.message === "string" && transientMessage.test(e.message))
    )
      return true;
    current =
      e.cause ??
      e.originalError ??
      e.driverAdapterError ??
      e.meta?.driverAdapterError;
  }
  return false;
}
