// Server-owned deadlines: the browser receives only the numeric delivery limit.
// Local inference is slower; this does not change tool budgets or paid-provider limits.
export function searchTimeouts(env: Record<string, string | undefined>, admin: boolean) {
  const local = admin && env.APP_ENV === "local" && env.BRAIN_CHAT_PROVIDER === "ollama";
  return local
    ? { processingMs: 120_000, deliveryMs: 130_000, retrievalMs: 30_000 }
    : { processingMs: 55_000, deliveryMs: 60_000, retrievalMs: 10_000 };
}

/** Admission time is part of the turn, not an extra allowance before processing. */
export function remainingSearchTime(processingMs: number, startedAt: number, now = performance.now()) {
  return Math.max(1, Math.floor(processingMs - Math.max(0, now - startedAt)));
}
