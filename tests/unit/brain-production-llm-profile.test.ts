import assert from "node:assert/strict";
import test from "node:test";
import { providerCredentials, serializedChatBody } from "../../src/lib/brain/model-provider";
import { chatEnabled } from "../../src/lib/brain/chat-contract";
import {
  assertProductionLlmRequest,
  productionLlmDevelopmentEnv,
  productionLlmProfile,
} from "../../src/lib/brain/production-llm-profile";

const schema = { type: "object", properties: { ok: { type: "boolean" } }, required: ["ok"], additionalProperties: false };
const messages = [{ role: "user", content: "Model check" }];

void test("live startup requires an existing OpenAI key while config checking needs none", () => {
  const env = productionLlmDevelopmentEnv({ APP_ENV: "local" });
  assert.doesNotThrow(() => serializedChatBody(env, messages, schema));
  assert.throws(() => providerCredentials("openai", env), /PROVIDER_DISABLED/);
});

void test("live development uses the real production request profile without credentials", () => {
  const env = productionLlmDevelopmentEnv({ APP_ENV: "local" });
  const body = JSON.parse(serializedChatBody(env, messages, schema));
  assert.equal(env.AI_MODE, "live");
  assert.equal(env.BRAIN_PUBLIC_CHAT_ENABLED, "false");
  assert.deepEqual(assertProductionLlmRequest("openai", body), productionLlmProfile);
});

void test("clean live launcher enables the actual local chat guard while public chat stays off", () => {
  for (const original of [{ APP_ENV: "local" }, {
    APP_ENV: "local", BRAIN_PREVIEW_ENABLED: "false", BRAIN_CHAT_ENABLED: "false",
    BRAIN_PUBLIC_CHAT_ENABLED: "true",
  }]) {
    const env = productionLlmDevelopmentEnv(original);
    assert.equal(chatEnabled(env), true);
    assert.equal(env.BRAIN_PREVIEW_ENABLED, "true");
    assert.equal(env.BRAIN_PUBLIC_CHAT_ENABLED, "false");
    assert.equal(chatEnabled({ ...env, BRAIN_PREVIEW_ENABLED: "false" }), false);
  }
});

void test("Ollama and Cloudflare chat are refused instead of silently substituted", () => {
  const env = productionLlmDevelopmentEnv({ APP_ENV: "local" });
  for (const provider of ["ollama", "cloudflare"])
    assert.throws(() => serializedChatBody({ ...env, BRAIN_CHAT_PROVIDER: provider }, messages, schema), /PROVIDER_CONFIG|PRODUCTION_LLM_PARITY_MISMATCH/);
});

void test("model or generation-setting drift is rejected before a provider call", () => {
  const env = productionLlmDevelopmentEnv({ APP_ENV: "local" });
  const body = JSON.parse(serializedChatBody(env, messages, schema));
  for (const changed of [
    { ...body, model: "gpt-6-astra" },
    { ...body, temperature: 0.7 },
    { ...body, reasoning_effort: "high" },
    { ...body, max_completion_tokens: 2048 },
    { ...body, store: true },
    { ...body, response_format: { type: "json_object" } },
  ]) assert.throws(() => assertProductionLlmRequest("openai", changed), /PRODUCTION_LLM_PARITY_MISMATCH/);
});

void test("profile does not switch a production process or expose existing secrets", () => {
  assert.throws(() => productionLlmDevelopmentEnv({ APP_ENV: "production" }), /LOCAL_ONLY/);
  const env = productionLlmDevelopmentEnv({ APP_ENV: "local", OPENAI_API_KEY: "do-not-export" });
  const report = assertProductionLlmRequest("openai", JSON.parse(serializedChatBody(env, messages, schema)));
  assert.equal(JSON.stringify(report).includes("do-not-export"), false);
});
