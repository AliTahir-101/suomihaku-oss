// The whole-question deadline is saved by the admin; per-tool limits stay bounded.
export function questionDeliveryMs(seconds: unknown = 120) {
  if (typeof seconds !== "number" || !Number.isInteger(seconds) || seconds < 30 || seconds > 300) throw Error("QUESTION_TIMEOUT");
  return seconds * 1000;
}
export function searchTimeouts(env: Record<string, string | undefined>, admin: boolean, seconds = 120) {
  const local = admin && env.APP_ENV === "local" && env.BRAIN_CHAT_PROVIDER === "ollama";
  const deliveryMs = questionDeliveryMs(seconds);
  return { processingMs: deliveryMs - 5000, deliveryMs, retrievalMs: local ? 30000 : 10000 };
}
/** Admission and network time count; receipt of headers never renews the deadline. */
export function remainingSearchTime(processingMs: number, startedAt: number, now = performance.now()) {
  return Math.max(1, Math.floor(processingMs - Math.max(0, now - startedAt)));
}
export function deliveryFromHeader(value: string | null, fallback: number) {
  const ms = value === null ? NaN : Number(value);
  return Number.isInteger(ms) && ms >= 30000 && ms <= 300000 && ms % 1000 === 0 ? ms : fallback;
}
