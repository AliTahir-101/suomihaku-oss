const reasons = [
  "total-changed",
  "content-changed",
  "unique-count-mismatch",
  "resource-repair-exhausted",
  "verification-rounds-exhausted",
  "legacy-repair-exhausted",
] as const;
const resources = [
  "organization",
  "general-description",
  "service",
  "service-channel",
  "connection",
] as const;
const feeds = ["archived", "published", "current"] as const;

export type PtvReconciliationDiagnostic = {
  reason: (typeof reasons)[number];
  resource: (typeof resources)[number];
  feed: (typeof feeds)[number];
  page: number;
  // Includes the refused fourth feed/repair attempt and seventh verify round.
  attempt?: number;
  expected?: number;
  observed?: number;
};

function ownValue(value: object, key: string): unknown {
  const field = Object.getOwnPropertyDescriptor(value, key);
  return field && "value" in field ? field.value : undefined;
}
function member<T extends string>(value: unknown, allowed: readonly T[]) {
  return typeof value === "string" && allowed.includes(value as T)
    ? (value as T)
    : undefined;
}
const integer = (value: unknown, minimum: number, maximum: number) =>
  typeof value === "number" &&
  Number.isSafeInteger(value) &&
  value >= minimum &&
  value <= maximum;

/** Project only closed labels and bounded counters, including after JSON storage.
 * Never evaluate getters or preserve source IDs, content, URLs or arbitrary text. */
export function sanitizePtvReconciliationDiagnostic(
  value: unknown,
): PtvReconciliationDiagnostic | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  try {
    const reason = member(ownValue(value, "reason"), reasons);
    const resource = member(ownValue(value, "resource"), resources);
    const feed = member(ownValue(value, "feed"), feeds);
    const page = ownValue(value, "page");
    if (!reason || !resource || !feed || !integer(page, 1, 5000)) return;
    const result: PtvReconciliationDiagnostic = {
      reason,
      resource,
      feed,
      page: page as number,
    };
    for (const key of ["attempt", "expected", "observed"] as const) {
      const candidate = ownValue(value, key);
      if (candidate === undefined) continue;
      if (!integer(candidate, 0, key === "attempt" ? 7 : 500000)) return;
      result[key] = candidate as number;
    }
    return result;
  } catch {
    // Proxy descriptors are untrusted too; diagnostics must not mask the error.
    return;
  }
}

export class PtvReconciliationError extends Error {
  readonly ptv: PtvReconciliationDiagnostic | undefined;

  constructor(diagnostic: PtvReconciliationDiagnostic, options?: ErrorOptions) {
    super("PTV_RECONCILIATION_EXHAUSTED", options);
    this.ptv = sanitizePtvReconciliationDiagnostic(diagnostic);
  }
}
