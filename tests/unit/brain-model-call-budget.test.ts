import assert from "node:assert/strict";
import test from "node:test";
import { modelCallBudget, modelCallPurposes, type ModelCallPurpose } from "../../src/lib/brain/model-call-budget";
import { chatRequest, serializedChatBody, providerResponseSafetyBytes } from "../../src/lib/brain/model-provider";
import { assertProductionLlmRequest, productionLlmDevelopmentEnv } from "../../src/lib/brain/production-llm-profile";
import { runStructuredModelPipeline } from "../../src/lib/brain/model-diagnostics";

const env = productionLlmDevelopmentEnv({ APP_ENV: "local", OPENAI_API_KEY: "fixture-only" });
const schema = { type: "object", additionalProperties: false, required: ["text"], properties: { text: { type: "string" } } };
const bytes = (value: string) => new TextEncoder().encode(value).length;
const envelope = (text: string, finish = "stop") => new Response(JSON.stringify({ choices: [{ finish_reason: finish, message: { content: JSON.stringify({ text }) } }] }));

for (const purpose of modelCallPurposes) void test(`${purpose}: exact UTF-8 preflight and dispatch share one input ceiling; no output cap`, () => {
  const budget = modelCallBudget("openai", purpose);
  assert.deepEqual(Object.keys(budget), ["maxRequestBytes"]);
  const prefix = "Suomi: äö. Русский: семья. Svenska: åäö. ";
  const base = bytes(serializedChatBody(env, [{ role: "user", content: prefix }], schema, purpose));
  const content = prefix + "x".repeat(budget.maxRequestBytes - base);
  const messages = [{ role: "user", content }];
  const preflight = serializedChatBody(env, messages, schema, purpose);
  assert.equal(bytes(preflight), budget.maxRequestBytes);
  assert.equal(chatRequest(env, messages, schema, purpose).body, preflight);
  const body = JSON.parse(preflight);
  assert.equal("max_completion_tokens" in body, false);
  assert.doesNotThrow(() => assertProductionLlmRequest("openai", body, purpose));
  assert.throws(() => assertProductionLlmRequest("openai", { ...body, max_completion_tokens: 1024 }, purpose), /PRODUCTION_LLM_PARITY_MISMATCH/);
  assert.throws(() => serializedChatBody(env, [{ role: "user", content: content + "ä" }], schema, purpose), /CONTEXT_LIMIT/);
  assert.throws(() => chatRequest(env, [{ role: "user", content: content + "ä" }], schema, purpose), /CONTEXT_LIMIT/);
});

void test("writing and verification keep their larger input ceilings; other providers have no budget", () => {
  const messages = [{ role: "user", content: "x".repeat(40000) }];
  assert.doesNotThrow(() => serializedChatBody(env, messages, schema, "evidence-write"));
  assert.doesNotThrow(() => serializedChatBody(env, messages, schema, "evidence-verify"));
  assert.throws(() => serializedChatBody(env, messages, schema), /CONTEXT_LIMIT/);
  for (const provider of ["cloudflare", "ollama"]) assert.throws(() => modelCallBudget(provider), /PROVIDER_CONFIG/);
});

for (const purpose of modelCallPurposes) void test(`${purpose}: long complete outputs parse without truncation; unfinished outputs still fail`, async () => {
  const text = "я".repeat(50000);
  const run = (response: Response) => runStructuredModelPipeline({ provider: "openai", purpose, schema,
    signal: new AbortController().signal, dispatch: async () => response });
  assert.deepEqual(await run(envelope(text)), { text });
  await assert.rejects(run(envelope("valid text", "length")), /INCOMPLETE_OUTPUT/);
  await assert.rejects(run(new Response("x".repeat(providerResponseSafetyBytes + 1))), /OUTPUT_LIMIT/);
});

void test("an unrecognized purpose cannot reserve, dispatch or substitute a wider allowance", async () => {
  let reservations = 0, dispatches = 0;
  const purpose = "client-unlimited" as ModelCallPurpose;
  assert.throws(() => serializedChatBody(env, [], schema, purpose), /MODEL_CALL_PURPOSE/);
  await assert.rejects(runStructuredModelPipeline({ provider: "openai", purpose, schema, signal: new AbortController().signal,
    reserve: async () => { reservations++; }, dispatch: async () => { dispatches++; return envelope("x"); } }), /MODEL_CALL_PURPOSE/);
  assert.equal(reservations, 0); assert.equal(dispatches, 0);
});
