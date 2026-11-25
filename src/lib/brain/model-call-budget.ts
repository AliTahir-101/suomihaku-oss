/** Server-owned call purposes, never a byte allowance supplied by a client or
 * model. The only per-purpose value left is the request-size ceiling used by
 * evidence packing (input bytes). There are no output-token, response-content,
 * cost or per-call caps; the single production spend control is the monthly
 * total-questions cap in chat-limits.ts. */
export const modelCallPurposes = ["structured", "evidence-write", "evidence-verify"] as const;
export type ModelCallPurpose = typeof modelCallPurposes[number];
const requestBudgets = Object.freeze({
  structured: Object.freeze({ maxRequestBytes: 32 * 1024 }),
  "evidence-write": Object.freeze({ maxRequestBytes: 48 * 1024 }),
  "evidence-verify": Object.freeze({ maxRequestBytes: 64 * 1024 }),
});
export function modelCallBudget(provider: string, purpose: ModelCallPurpose = "structured") {
  if (provider !== "openai") throw Error("PROVIDER_CONFIG");
  if (!modelCallPurposes.includes(purpose)) throw Error("MODEL_CALL_PURPOSE");
  return requestBudgets[purpose];
}
