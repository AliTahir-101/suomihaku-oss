// Server-owned deadlines: the browser receives only the numeric delivery limit.
// Local inference is slower; this does not change tool budgets or paid-provider limits.
export function searchTimeouts(env: Record<string, string | undefined>, admin: boolean) {
  const local = admin && env.APP_ENV === "local" && env.BRAIN_CHAT_PROVIDER === "ollama";
  return local
    ? { processingMs: 120_000, deliveryMs: 130_000, retrievalMs: 30_000 }
    : { processingMs: 25_000, deliveryMs: 30_000, retrievalMs: 10_000 };
}
