import { modelCallBudget, type ModelCallPurpose } from "./model-call-budget";
/** Same deployed admin model verified on 11 November 2026.
 * Purpose budgets are the owner-authorized candidate for this code revision;
 * they are not deployment-verified until that revision is released.
 * This profile contains no credentials and makes no requests.
 */
export const productionLlmProfile = Object.freeze({
  provider: "openai",
  model: "gpt-6-luna",
  temperature: 0,
  maxCompletionTokens: modelCallBudget("openai").maxCompletionTokens,
  reasoningEffort: "none",
  store: false,
  strictJson: true,
});
export function productionLlmProfileForPurpose(purpose: ModelCallPurpose = "structured") {
  return Object.freeze({ ...productionLlmProfile, maxCompletionTokens: modelCallBudget("openai", purpose).maxCompletionTokens });
}

type Environment = Record<string, string | undefined>;

/** Explicit live-development overlay; existing secret values stay in memory. */
export function productionLlmDevelopmentEnv(env: Environment): Environment {
  if (env.APP_ENV !== undefined && env.APP_ENV !== "local")
    throw Error("PRODUCTION_LLM_DEV_LOCAL_ONLY");
  return {
    ...env,
    APP_ENV: "local",
    AI_MODE: "live",
    BRAIN_CHAT_PROVIDER: productionLlmProfile.provider,
    BRAIN_OPENAI_ENABLED: "true",
    BRAIN_PRODUCTION_LLM_PARITY: "true",
    BRAIN_PREVIEW_ENABLED: "true",
    BRAIN_CHAT_ENABLED: "true",
    BRAIN_ADMIN_CHAT_ENABLED: "true",
    BRAIN_PUBLIC_CHAT_ENABLED: "false",
    BRAIN_LOCAL_USAGE_BUDGET: "true",
  };
}

/** Check the actual serialized request, before dispatch, without exposing text. */
export function assertProductionLlmRequest(
  provider: string,
  body: Record<string, unknown>,
  purpose: ModelCallPurpose = "structured",
) {
  const expectedProfile = productionLlmProfileForPurpose(purpose);
  const response = body.response_format as
    | { type?: unknown; json_schema?: { strict?: unknown } }
    | undefined;
  const actual = {
    provider,
    model: body.model,
    temperature: body.temperature,
    maxCompletionTokens: body.max_completion_tokens,
    reasoningEffort: body.reasoning_effort,
    store: body.store,
    strictJson:
      response?.type === "json_schema" && response.json_schema?.strict === true,
  };
  if (
    Object.entries(expectedProfile).some(
      ([key, expected]) => actual[key as keyof typeof actual] !== expected,
    )
  )
    throw Error("PRODUCTION_LLM_PARITY_MISMATCH");
  return expectedProfile;
}
