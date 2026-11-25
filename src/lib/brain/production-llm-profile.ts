import { type ModelCallPurpose } from "./model-call-budget";
import { productionEmbeddingRevision } from "./embedding-contract";
/** The single chat profile for local development and production.
 * No output-token cap (cut-off completions produce wrong answers).
 * This profile contains no credentials and makes no requests.
 */
export const productionLlmProfile = Object.freeze({
  provider: "openai",
  model: "gpt-6-luna",
  temperature: 0,
  reasoningEffort: "none",
  store: false,
  strictJson: true,
});
export function productionLlmProfileForPurpose(_purpose: ModelCallPurpose = "structured") {
  void _purpose; // One profile for every purpose: no per-purpose output cap.
  return productionLlmProfile;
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
    BRAIN_EMBEDDING_PROVIDER: "cloudflare",
    BRAIN_REMOTE_EMBEDDINGS_ENABLED: "true",
    BRAIN_EMBEDDING_REVISION: productionEmbeddingRevision,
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
    reasoningEffort: body.reasoning_effort,
    store: body.store,
    strictJson:
      response?.type === "json_schema" && response.json_schema?.strict === true,
  };
  if (
    "max_completion_tokens" in body ||
    "max_tokens" in body ||
    Object.entries(expectedProfile).some(
      ([key, expected]) => actual[key as keyof typeof actual] !== expected,
    )
  )
    throw Error("PRODUCTION_LLM_PARITY_MISMATCH");
  return expectedProfile;
}
