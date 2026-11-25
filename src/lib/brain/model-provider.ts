import {openaiResponseSchema} from "./openai-schema";
export {explicitSchemaTypes,checkedModelOutput} from "./openai-schema";
import { modelTrustMessages } from "./model-trust";
import { assertProductionLlmRequest } from "./production-llm-profile";
import { modelCallBudget, type ModelCallPurpose } from "./model-call-budget";
// Server configuration only. Never populate this from request parameters.
// Local development and production use the same production profile: OpenAI
// chat and Cloudflare Qwen embeddings. There is no default and no fallback
// provider; missing or different configuration fails loudly.
export type ModelProvider = "openai" | "cloudflare";
export type ModelEnv = Record<string, string | undefined>;
export const productionChatProvider = "openai" as const;
export function modelProvider(env: ModelEnv): "openai" {
  const value = env.BRAIN_CHAT_PROVIDER;
  if (value !== productionChatProvider) throw Error("PROVIDER_CONFIG");
  if (env.BRAIN_OPENAI_ENABLED !== "true") throw Error("PROVIDER_DISABLED");
  return productionChatProvider;
}
export function providerCredentials(
  provider: ModelProvider,
  env: ModelEnv,
): { base: string; headers: Record<string, string> } {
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
  if (provider !== "cloudflare") throw Error("PROVIDER_CONFIG");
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
/** The only chat model. Embeddings live in embedding-contract.ts. */
export const chatModels = {
  openai: "gpt-6-luna",
} as const;
/** Fails at startup/config validation instead of on the first user question. */
export function assertBrainModelConfig(env: ModelEnv) {
  modelProvider(env);
  providerCredentials("openai", env);
  return { provider: productionChatProvider, model: chatModels.openai };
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
    url: config.base + "/chat/completions",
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
  provider: "openai",
  messages: { role: string; content: string }[],
  schema: object,
  purpose: ModelCallPurpose,
) {
  const budget = modelCallBudget(provider, purpose);
  // No output-token cap: a capped completion can be cut off and produce a
  // wrong or partial answer. Spend is bounded by the monthly message cap.
  const body = {
    model: chatModels[provider],
    messages,
    temperature: 0,
    reasoning_effort: "none",
    store: false,
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "plan",
        strict: true,
        schema: openaiResponseSchema(schema),
      },
    },
  };
  // Every environment sends exactly the production request shape.
  assertProductionLlmRequest(provider, body, purpose);
  const text = JSON.stringify(body);
  // Input-size ceiling used by evidence packing; not an output or usage cap.
  if (new TextEncoder().encode(text).length > budget.maxRequestBytes)
    throw Error("CONTEXT_LIMIT");
  return text;
}
/** Memory-safety bound for reading a provider body, not an answer-size cap. */
export const providerResponseSafetyBytes = 4 * 1024 * 1024;
export async function boundedModelJson(
  response: Response,
  maxBytes = providerResponseSafetyBytes,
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
export function chatContent(
  provider: ModelProvider,
  raw: unknown,
  _purpose: ModelCallPurpose = "structured",
): string {
  void _purpose; // No per-purpose content cap: complete output is never truncated.
  if (provider !== "openai") throw Error("PROVIDER_CONFIG");
  const data = raw as {
    choices?: {
      finish_reason?: string;
      message?: { content?: string; refusal?: string };
    }[];
  };
  const choice = data?.choices?.[0];
  if (choice?.finish_reason !== "stop" || !!choice.message?.refusal)
    throw Error("INCOMPLETE_OUTPUT");
  const content = choice?.message?.content;
  if (typeof content !== "string") throw Error("PROVIDER");
  return content;
}
