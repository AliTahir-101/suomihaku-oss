// The optional local page ceiling is independent of the shared browser budget.
// null means no page-count stop; per-page, batch, disk and spending guards remain.
export function sourcePageLimit(
  env: Record<string, string | undefined> = process.env,
): number | null {
  const raw = env.BRAIN_SOURCE_PAGE_LIMIT ?? "500";
  if (raw === "unlimited") {
    if (env.APP_ENV !== "local") throw Error("SOURCE_LIMIT_LOCAL_ONLY");
    return null;
  }
  if (!/^\d+$/.test(raw)) throw Error("SOURCE_LIMIT_CONFIG");
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < 1 || n > 10000)
    throw Error("SOURCE_LIMIT_CONFIG");
  if (n !== 500 && env.APP_ENV !== "local")
    throw Error("SOURCE_LIMIT_LOCAL_ONLY");
  return n;
}
