import type { Prisma } from "@prisma/client";

export const retryKey = (jobKey: string) => "refresh-retry:" + jobKey;
export type RetryState = {
  runId: string;
  revision: number;
  periodEnd: number;
  retries: number;
  retryAt: number | null;
};

export function parseRetry(raw?: string | null): RetryState | null {
  try {
    const s = JSON.parse(raw ?? "null") as RetryState | null;
    return s &&
      typeof s.runId === "string" &&
      Number.isSafeInteger(s.revision) &&
      Number.isSafeInteger(s.periodEnd) &&
      Number.isInteger(s.retries) &&
      s.retries >= 0 &&
      s.retries <= 3 &&
      (s.retryAt === null || Number.isSafeInteger(s.retryAt))
      ? s
      : null;
  } catch {
    return null;
  }
}

/** Only operational failures are retried. Unknown/schema/policy failures need review. */
export function retryable(code: string) {
  if (/QUARANTINE|REVIEW|INITIAL_IMPORT_REQUIRED|CATCHUP_REQUIRED/.test(code))
    return false;
  return /^(IMPORT_FAILED|PTV_IMPORT_FAILED|LEASE_EXPIRED|PROVIDER_BUSY|PTV_BUSY|PTV_NETWORK|PTV_HTTP|PTV_RETRY_EXHAUSTED|PTV_DEFERRED|SOURCE_NETWORK|SOURCE_HTTP|SOURCE_RETRY_EXHAUSTED|SOURCE_DEFERRED|RUN_BUDGET|LEASE_LOST|JOB_LEASE_LOST|PTV_RUN_BUDGET|PTV_LEASE_LOST|PTV_JOB_LEASE_LOST|PTV_DB_TIMEOUT|WEATHER_TX_TIMEOUT|WEATHER_LEASE|WEATHER_PUBLICATION_CHANGED|FMI_HTTP|FMI_TIMEOUT|FMI_NETWORK)$/.test(
    code,
  );
}

export function retryTime(state: RetryState, code: string, now: number) {
  if (!retryable(code) || state.retries >= 3) return null;
  const at = now + [1, 4, 8][state.retries] * 3600000;
  return at < state.periodEnd ? at : null;
}

/** Caller holds the failed run fence and commits its failure in this transaction.
 * Schedule lock serializes configuration, queueing and retries. Manual runs have
 * no matching state. The run/revision/due checks reject stale completions. */
export async function scheduleFailedRetry(
  tx: Prisma.TransactionClient,
  run: { id: string; jobKey: string },
  code: string,
  now = Date.now(),
) {
  const [schedule] = await tx.$queryRaw<
    Array<{
      enabled: boolean;
      revision: number;
      nextRunAt: Date;
    }>
  >`SELECT enabled,revision,"nextRunAt" FROM "JobSchedule" WHERE key=${run.jobKey} FOR UPDATE`;
  if (!schedule?.enabled) return;
  const record = await tx.appMetadata.findUnique({
    where: { key: retryKey(run.jobKey) },
  });
  const state = parseRetry(record?.value);
  if (
    !state ||
    state.runId !== run.id ||
    state.revision !== schedule.revision ||
    state.retryAt !== null ||
    schedule.nextRunAt.getTime() !== state.periodEnd
  )
    return;
  const at = retryTime(state, code, now);
  if (at === null) return;
  await tx.jobSchedule.update({
    where: { key: run.jobKey },
    data: { nextRunAt: new Date(at) },
  });
  await tx.appMetadata.update({
    where: { key: retryKey(run.jobKey) },
    data: {
      value: JSON.stringify({
        ...state,
        retries: state.retries + 1,
        retryAt: at,
      }),
    },
  });
}
