import {openaiResponseSchema} from "./openai-schema";
export {explicitSchemaTypes,checkedModelOutput} from "./openai-schema";
import { modelTrustMessages } from "./model-trust";
import { assertProductionLlmRequest } from "./production-llm-profile";
import { modelCallBudget, type ModelCallPurpose } from "./model-call-budget";
// Server configuration only. Never populate this from request parameters.
export type ModelProvider = "ollama" | "cloudflare" | "openai";
export type ModelEnv = Record<string, string | undefined>;
export function modelProvider(env: ModelEnv): ModelProvider {
  const value = env.BRAIN_CHAT_PROVIDER ?? "cloudflare";
  if (!["ollama", "cloudflare", "openai"].includes(value))
    throw Error("PROVIDER_CONFIG");
  if (value === "ollama" && env.APP_ENV !== "local") throw Error("LOCAL_ONLY");
  if (value === "openai" && env.BRAIN_OPENAI_ENABLED !== "true")
    throw Error("PROVIDER_DISABLED");
  return value as ModelProvider;
}
export function ollamaBase(env: ModelEnv) {
  if (env.APP_ENV !== "local") throw Error("LOCAL_ONLY");
  const url = new URL(env.BRAIN_OLLAMA_URL ?? "http://127.0.0.1:11434");
  if (
    url.protocol !== "http:" ||
    !["127.0.0.1", "[::1]"].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw Error("LOCAL_ENDPOINT_REQUIRED");
  return url.origin;
}
export function providerCredentials(
  provider: ModelProvider,
  env: ModelEnv,
): { base: string; headers: Record<string, string> } {
  if (provider === "ollama")
    return {
      base: ollamaBase(env),
      headers: { "Content-Type": "application/json" },
    };
  if (provider === "openai") {
    if (env.BRAIN_OPENAI_ENABLED !== "true" || !env.OPENAI_API_KEY)
      throw Error("PROVIDER_DISABLED");
    return {
      base: "https://api.openai.com/v1",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
    };
  }
  if (
    !env.CF_ACCOUNT_ID ||
    !/^[a-f0-9]{32}$/.test(env.CF_ACCOUNT_ID) ||
    !env.CF_AI_TOKEN
  )
    throw Error("CONFIG");
  return {
    base: `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/ai`,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.CF_AI_TOKEN}`,
    },
  };
}
export const chatModels = {
  ollama: "qwen3.5:4b",
  cloudflare: "@cf/zai-org/glm-5.3-flash",
  openai: "gpt-6-luna",
} as const;
export function localChatModel(env: ModelEnv) {
  const model = env.BRAIN_OLLAMA_MODEL ?? chatModels.ollama;
  if (
    env.APP_ENV !== "local" ||
    !["qwen3.5:4b", "qwen3.5:9b-q4_K_M"].includes(model)
  )
    throw Error("LOCAL_MODEL_CONFIG");
  return model;
}
export function chatRequest(
  env: ModelEnv,
  messages: { role: string; content: string }[],
  schema: object,
  purpose: ModelCallPurpose = "structured",
) {
  messages = modelTrustMessages(messages);
  const provider = modelProvider(env),
    config = providerCredentials(provider, env);
  const text = serializedTrustedChatBody(env, provider, messages, schema, purpose);
  return {
    provider,
    url:
      config.base +
      (provider === "ollama"
        ? "/api/chat"
        : provider === "cloudflare"
          ? "/v1/chat/completions"
          : "/chat/completions"),
    headers: config.headers,
    body: text,
  };
}
/** Exact request-body preflight without loading credentials or dispatching. */
export function serializedChatBody(
  env: ModelEnv,
  messages: { role: string; content: string }[],
  schema: object,
  purpose: ModelCallPurpose = "structured",
) {
  messages = modelTrustMessages(messages);
  const provider = modelProvider(env);
  return serializedTrustedChatBody(env, provider, messages, schema, purpose);
}
function serializedTrustedChatBody(
  env: ModelEnv,
  provider: ModelProvider,
  messages: { role: string; content: string }[],
  schema: object,
  purpose: ModelCallPurpose,
) {
  const budget = modelCallBudget(provider, purpose);
  const body =
    provider === "ollama"
      ? {
          model: localChatModel(env),
          messages,
          format: schema,
          stream: false,
          think: false,
          keep_alive: "5m",
          options: {
            temperature: 0,
            num_ctx: 8192,
              num_batch: 128,
            num_predict: 512,
          },
        }
      : {
          model: chatModels[provider],
          messages,
          temperature: 0,
          max_completion_tokens: budget.maxCompletionTokens,
          ...(provider === "cloudflare"
            ? { reasoning_effort: "low", store: false }
            : { reasoning_effort: "none", store: false }),
          response_format: {
            type: "json_schema",
            json_schema: { name: "plan", strict: true, schema: provider === "openai" ? openaiResponseSchema(schema) : schema },
          },
        };
  if (
    env.APP_ENV === "local" &&
    env.BRAIN_PRODUCTION_LLM_PARITY === "true"
  )
    assertProductionLlmRequest(provider, body, purpose);
  const text = JSON.stringify(body);
  if (new TextEncoder().encode(text).length > budget.maxRequestBytes)
    throw Error("CONTEXT_LIMIT");
  return text;
}
export async function boundedModelJson(
  response: Response,
  maxBytes = 32768,
): Promise<unknown> {
  // Provider calls use manual redirects for Workers compatibility. Every 3xx
  // remains an error; credentials are never forwarded to a redirected host.
  if (!response.ok || !response.body) throw Error("PROVIDER");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) throw Error("OUTPUT_LIMIT");
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}
export function chatContent(provider: ModelProvider, raw: unknown, purpose: ModelCallPurpose = "structured"): string {
  const budget = modelCallBudget(provider, purpose);
  const data = raw as {
    done?: boolean;
    done_reason?: string;
    message?: { content?: string };
    choices?: {
      finish_reason?: string;
      message?: { content?: string; refusal?: string };
    }[];
  };
  const choice = data?.choices?.[0];
  if (
    provider === "ollama"
      ? data?.done !== true || data.done_reason === "length"
      : choice?.finish_reason !== "stop" || !!choice.message?.refusal
  )
    throw Error("INCOMPLETE_OUTPUT");
  const content =
    provider === "ollama" ? data.message?.content : choice?.message?.content;
  if (typeof content !== "string" || content.length > budget.maxContentChars)
    throw Error("PROVIDER");
  return content;
}
