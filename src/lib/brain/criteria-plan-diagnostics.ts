export const criteriaPlanDiagnosticPhases = [
  "canonical-plan", "place-binding", "measure-selection", "rank-scope",
  "guidance-query", "ranking-order", "constraint-generation",
  "constraint-validation", "semantic-agreement", "final-validation",
] as const;
export const criteriaPlanRejectionReasons = [
  "CRITERIA_PLAN", "MISSING_REQUIREMENT", "DUPLICATE_CRITERION",
  "OVERLAPPING_CRITERION", "UNMENTIONED_PLACE", "MEASURE_OUTSIDE_SHORTLIST",
  "RANK_SCOPE", "WEB_QUERY", "AMBIGUOUS_ORDER", "INVALID_DECISION",
  "SEMANTIC_CONSTRAINTS", "SEMANTIC_CONSTRAINT_MISMATCH", "OTHER",
] as const;
export type CriteriaPlanDiagnostic = {
  phase: typeof criteriaPlanDiagnosticPhases[number];
  attempt: 1 | 2;
  reason: typeof criteriaPlanRejectionReasons[number];
};
const fields = ["phase", "attempt", "reason"];
const finalErrors = new WeakMap<Error, CriteriaPlanDiagnostic>();

/** Project only three reviewed primitive fields. Accessors, symbols, extra
 * fields and non-plain records contribute no diagnostic. */
export function checkedCriteriaPlanDiagnostic(input: unknown): CriteriaPlanDiagnostic | undefined {
  try {
    if (!input || typeof input !== "object" || ![Object.prototype, null].includes(Object.getPrototypeOf(input))) return;
    const keys = Reflect.ownKeys(input);
    if (keys.length !== fields.length || keys.some(key => typeof key !== "string" || !fields.includes(key))) return;
    const descriptors = Object.getOwnPropertyDescriptors(input);
    if (fields.some(key => !Object.hasOwn(descriptors[key], "value"))) return;
    const phase: unknown = descriptors.phase.value, attempt: unknown = descriptors.attempt.value,
      reason: unknown = descriptors.reason.value;
    if (typeof phase !== "string" || !criteriaPlanDiagnosticPhases.includes(phase as CriteriaPlanDiagnostic["phase"])
      || (attempt !== 1 && attempt !== 2)
      || typeof reason !== "string" || !criteriaPlanRejectionReasons.includes(reason as CriteriaPlanDiagnostic["reason"])) return;
    return Object.freeze({ phase: phase as CriteriaPlanDiagnostic["phase"], attempt,
      reason: reason as CriteriaPlanDiagnostic["reason"] });
  } catch { return; }
}

/** The existing repair loop may use arbitrary feedback internally. Only a
 * fixed validation reason, never its source text or a hash, crosses logging. */
export function criteriaPlanRejectionReason(value: unknown): CriteriaPlanDiagnostic["reason"] {
  try {
    return typeof value === "string" && criteriaPlanRejectionReasons.includes(value as CriteriaPlanDiagnostic["reason"])
      ? value as CriteriaPlanDiagnostic["reason"] : "OTHER";
  } catch { return "OTHER"; }
}

/** Observing a final error cannot mutate it or replace its behavior. The weak
 * key retains no draft, request text or exception properties and expires at GC. */
export function rememberCriteriaPlanDiagnostic(error: unknown, input: unknown): void {
  try {
    const diagnostic = checkedCriteriaPlanDiagnostic(input);
    if (error instanceof Error && diagnostic && !finalErrors.has(error)) finalErrors.set(error, diagnostic);
  } catch { /* Diagnostics must not change the original exception. */ }
}

export function criteriaPlanDiagnostic(error: unknown): CriteriaPlanDiagnostic | undefined {
  try {
    return error instanceof Error ? checkedCriteriaPlanDiagnostic(finalErrors.get(error)) : undefined;
  } catch { return; }
}
