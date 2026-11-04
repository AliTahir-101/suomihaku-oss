import { checkedModelFailureDiagnostic, type ModelFailureDiagnostic } from "./model-diagnostics";
import { checkedCriteriaPlanDiagnostic, criteriaPlanDiagnostic, type CriteriaPlanDiagnostic } from "./criteria-plan-diagnostics";
import { checkedCriteriaAgreementDiagnostic, criteriaAgreementDiagnostic, type CriteriaAgreementDiagnostic } from "./criteria-agreement-diagnostics";

// Syntax alone cannot establish that an exception message is safe to retain.
export const safeSearchErrorCodes = [
  "REQUEST_FAILED", "PROVIDER", "PROVIDER_CONFIG", "PROVIDER_DISABLED",
  "INCOMPLETE_OUTPUT", "MODEL_SCHEMA_INVALID", "CONTEXT_LIMIT", "OUTPUT_LIMIT",
  "LOCAL_ONLY", "LOCAL_ADMIN_REQUIRED", "ADMIN_PREVIEW_ONLY", "TURN_CALL_LIMIT",
  "PREPARATION_CONFIG", "PREPARATION_DATABASE", "PREPARATION_BINDING",
  "PREPARATION_ID_HASH", "PREPARATION_PUBLICATION_CHANGED", "PREPARATION_CORPUS_CHANGED",
  "PREPARATION_RECORD_MISSING_OR_OVERSIZED", "PREPARATION_RECORD_HASH",
  "PREPARATION_RECORD_BOUND", "PREPARATION_CONTEXT_BOUND", "PREPARATION_CONCEPTS",
  "PREPARATION_REFERENCE", "PREPARATION_UNDEFINED", "PREPARATION_EMBEDDING_PROVIDER",
  "REQUEST_CONTEXT", "REQUEST_CONTEXT_ANCHOR", "PLACE_DECISION", "CRITERIA_PLAN",
  "SECURITY_SCREENING_UNAVAILABLE", "SECURITY_SCREENING_BLOCKED", "SECURITY_RESPONSE",
  "SECURITY_USAGE", "SECURITY_CONTEXT_LIMIT", "DECISION_REVIEW_ONLY", "DECISION_CONFIG",
  "DECISION_CONTRACT", "DECISION_CONTEXT_LIMIT", "INVALID_INPUT",
] as const;
export type SafeSearchErrorEvent = {
  event: "brain-search-failure";
  schema: 1;
  requestId: string | null;
  code: typeof safeSearchErrorCodes[number];
  diagnostic?: ModelFailureDiagnostic;
  plannerDiagnostic?: CriteriaPlanDiagnostic;
  agreementDiagnostic?: CriteriaAgreementDiagnostic;
};
function knownCode(error: unknown): SafeSearchErrorEvent["code"] {
  try {
    if (error instanceof Error) {
      const property = Object.getOwnPropertyDescriptor(error, "message");
      const value: unknown = property && Object.hasOwn(property, "value") ? property.value : undefined;
      if (typeof value === "string" && safeSearchErrorCodes.includes(value as SafeSearchErrorEvent["code"]))
        return value as SafeSearchErrorEvent["code"];
    }
  } catch { /* Never inspect arbitrary getters, causes, stacks or messages. */ }
  return "REQUEST_FAILED";
}
/** requestId is supplied only by the route's crypto.randomUUID(), never a
 * request header/body. Reject malformed correlation data rather than echo it. */
export function safeSearchErrorEvent(error: unknown, requestId: unknown, diagnostic?: unknown): SafeSearchErrorEvent {
  const checked = checkedModelFailureDiagnostic(diagnostic);
  const code = knownCode(error);
  const plannerDiagnostic = code === "CRITERIA_PLAN" ? checkedCriteriaPlanDiagnostic(criteriaPlanDiagnostic(error)) : undefined;
  const agreementDiagnostic = plannerDiagnostic?.phase === "semantic-agreement" && plannerDiagnostic.reason === "SEMANTIC_CONSTRAINT_MISMATCH"
    ? checkedCriteriaAgreementDiagnostic(criteriaAgreementDiagnostic(error)) : undefined;
  return Object.freeze({
    event: "brain-search-failure", schema: 1,
    requestId: typeof requestId === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(requestId) ? requestId : null,
    code, ...(checked ? { diagnostic: checked } : {}), ...(plannerDiagnostic ? { plannerDiagnostic } : {}),
    ...(agreementDiagnostic ? { agreementDiagnostic } : {}),
  });
}
/** One structured record. Logging must never replace an error or prevent the
 * existing client frame/release path from completing. No Error object is sent. */
export function logSafeSearchError(error: unknown, requestId: unknown, diagnostic?: unknown,
  emit: (event: SafeSearchErrorEvent) => void = event => console.error(JSON.stringify(event))) {
  try { emit(safeSearchErrorEvent(error, requestId, diagnostic)); return true; }
  catch { return false; }
}
