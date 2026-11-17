import { refreshDiagnostics } from "../refresh-diagnostics";

/** Consecutive transient database timeouts a national PTV run may absorb
 * before it fails and enters the normal scheduled-retry path. Any committed
 * checkpoint progress resets the count. */
export const ptvDbTimeoutRequeues = 6;

/**
 * True for an interactive-transaction or statement timeout (Prisma P2028,
 * PostgreSQL 57014). These are capacity signals, not data or integrity
 * failures: every earlier national-import checkpoint already committed, so the
 * staging build must be kept and resumed instead of discarded.
 * Only fixed codes and fixed phrases are inspected; no text is propagated.
 */
export function isPtvDbTimeout(error: unknown): boolean {
  const codes = refreshDiagnostics(error);
  if (codes.prismaCode === "P2028" || codes.sqlState === "57014") return true;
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
      meta?: { code?: unknown };
      cause?: unknown;
    };
    if (
      e.code === "P2028" ||
      e.code === "57014" ||
      e.meta?.code === "57014" ||
      (typeof e.message === "string" &&
        /transaction already closed|transaction api error|unable to start a transaction|transaction[^.]*timed? ?out|statement timeout/i.test(
          e.message,
        ))
    )
      return true;
    current = e.cause;
  }
  return false;
}
