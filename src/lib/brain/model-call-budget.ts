/** Server-owned purposes, never a token/byte allowance supplied by a client or model. */
export const modelCallPurposes = ["structured", "evidence-write", "evidence-verify"] as const;
export type ModelCallPurpose = typeof modelCallPurposes[number];
const openaiBudgets = Object.freeze({
  structured: Object.freeze({ maxRequestBytes: 32 * 1024, maxCompletionTokens: 1024, maxResponseBytes: 64 * 1024, maxContentChars: 8192 }),
  "evidence-write": Object.freeze({ maxRequestBytes: 48 * 1024, maxCompletionTokens: 2048, maxResponseBytes: 64 * 1024, maxContentChars: 16384 }),
  "evidence-verify": Object.freeze({ maxRequestBytes: 64 * 1024, maxCompletionTokens: 1536, maxResponseBytes: 64 * 1024, maxContentChars: 12288 }),
});
const legacyBudget = Object.freeze({ maxRequestBytes: 24000, maxCompletionTokens: 512, maxResponseBytes: 32768, maxContentChars: 6000 });
export function modelCallBudget(provider: string, purpose: ModelCallPurpose = "structured") {
  if (!["openai", "cloudflare", "ollama"].includes(provider)) throw Error("UNPRICED_PROVIDER");
  if (!modelCallPurposes.includes(purpose)) throw Error("MODEL_CALL_PURPOSE");
  return provider === "openai" ? openaiBudgets[purpose] : legacyBudget;
}
