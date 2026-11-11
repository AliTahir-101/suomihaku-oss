import assert from "node:assert/strict";
import test from "node:test";
import { modelCallBudget, modelCallPurposes, type ModelCallPurpose } from "../../src/lib/brain/model-call-budget";
import { chatRequest, serializedChatBody } from "../../src/lib/brain/model-provider";
import { assertProductionLlmRequest, productionLlmDevelopmentEnv } from "../../src/lib/brain/production-llm-profile";
import { runStructuredModelPipeline } from "../../src/lib/brain/model-diagnostics";
import { searchCost } from "../../src/lib/brain/chat-limits";

const env = productionLlmDevelopmentEnv({ APP_ENV: "local", OPENAI_API_KEY: "fixture-only" });
const schema = { type: "object", additionalProperties: false, required: ["text"], properties: { text: { type: "string" } } };
const bytes = (value: string) => new TextEncoder().encode(value).length;
const envelope = (text: string, finish = "stop") => new Response(JSON.stringify({ choices: [{ finish_reason: finish, message: { content: JSON.stringify({ text }) } }] }));

for (const purpose of modelCallPurposes) void test(`${purpose}: exact UTF-8 preflight, dispatch, profile and reservation share one bound`, () => {
  const budget = modelCallBudget("openai", purpose);
  const prefix = "Suomi: äö. Русский: семья. Svenska: åäö. ";
  const base = bytes(serializedChatBody(env, [{ role: "user", content: prefix }], schema, purpose));
  const content = prefix + "x".repeat(budget.maxRequestBytes - base);
  const messages = [{ role: "user", content }];
  const preflight = serializedChatBody(env, messages, schema, purpose);
  assert.equal(bytes(preflight), budget.maxRequestBytes);
  assert.equal(chatRequest(env, messages, schema, purpose).body, preflight);
  const body = JSON.parse(preflight);
  assert.equal(assertProductionLlmRequest("openai", body, purpose).maxCompletionTokens, budget.maxCompletionTokens);
  assert.ok(searchCost("chat", bytes(preflight), "openai", purpose) > 0);
  // One non-ASCII character exceeds the byte budget even though character count remains lower.
  assert.throws(() => serializedChatBody(env, [{ role: "user", content: content + "ä" }], schema, purpose), /CONTEXT_LIMIT/);
  assert.throws(() => chatRequest(env, [{ role: "user", content: content + "ä" }], schema, purpose), /CONTEXT_LIMIT/);
  assert.throws(() => searchCost("chat", budget.maxRequestBytes + 1, "openai", purpose), /CONTEXT_LIMIT/);
  for (const other of modelCallPurposes.filter(value => value !== purpose))
    assert.throws(() => assertProductionLlmRequest("openai", body, other), /PRODUCTION_LLM_PARITY_MISMATCH/);
});

void test("larger writing and verification requests do not fit the selector or legacy provider by accident", () => {
  const messages = [{ role: "user", content: "x".repeat(40000) }];
  assert.doesNotThrow(() => serializedChatBody(env, messages, schema, "evidence-write"));
  assert.doesNotThrow(() => serializedChatBody(env, messages, schema, "evidence-verify"));
  assert.throws(() => serializedChatBody(env, messages, schema), /CONTEXT_LIMIT/);
  for (const provider of ["cloudflare", "ollama"] as const) {
    const legacy = { APP_ENV: "local", BRAIN_CHAT_PROVIDER: provider };
    for (const purpose of modelCallPurposes) {
      assert.throws(() => serializedChatBody(legacy, messages, schema, purpose), /CONTEXT_LIMIT/);
      const body = JSON.parse(serializedChatBody(legacy, [], schema, purpose));
      assert.equal(provider === "ollama" ? body.options.num_predict : body.max_completion_tokens, 512);
      assert.equal(modelCallBudget(provider, purpose).maxContentChars, 6000);
    }
  }
});

void test("reservation covers selected output capacity and preserves security/embedding bounds", () => {
  assert.equal(searchCost("chat", 32768, "openai", "structured"), 4793);
  assert.equal(searchCost("chat", 49152, "openai", "evidence-write"), 7373);
  assert.equal(searchCost("chat", 65536, "openai", "evidence-verify"), 9032);
  const input = 25033;
  assert.ok(searchCost("chat", input, "openai", "evidence-write") > searchCost("chat", input, "openai", "evidence-verify"));
  assert.throws(() => searchCost("chat", input, "cloudflare", "evidence-verify"), /CONTEXT_LIMIT/);
  for (const [kind, provider] of [["security", "neon-jev"], ["embedding", "cloudflare"]] as const) {
    assert.ok(searchCost(kind, 24000, provider) > 0);
    assert.throws(() => searchCost(kind, 24001, provider), /CONTEXT_LIMIT/);
    assert.throws(() => searchCost(kind, 100, provider, "evidence-write"), /MODEL_CALL_PURPOSE/);
  }
});

for (const purpose of modelCallPurposes) void test(`${purpose}: complete larger outputs parse, but content overflow and truncation still fail`, async () => {
  const budget = modelCallBudget("openai", purpose);
  const text = "я".repeat(budget.maxContentChars - JSON.stringify({ text: "" }).length);
  const run = (response: Response) => runStructuredModelPipeline({ provider: "openai", purpose, schema,
    signal: new AbortController().signal, dispatch: async () => response });
  assert.deepEqual(await run(envelope(text)), { text });
  await assert.rejects(run(envelope(text + "x")), /PROVIDER/);
  await assert.rejects(run(envelope("valid text", "length")), /INCOMPLETE_OUTPUT/);
  await assert.rejects(run(new Response("x".repeat(budget.maxResponseBytes + 1))), /OUTPUT_LIMIT/);
});

void test("an unrecognized purpose cannot reserve, dispatch or substitute a wider allowance", async () => {
  let reservations = 0, dispatches = 0;
  const purpose = "client-unlimited" as ModelCallPurpose;
  assert.throws(() => serializedChatBody(env, [], schema, purpose), /MODEL_CALL_PURPOSE/);
  assert.throws(() => searchCost("chat", 100, "openai", purpose), /MODEL_CALL_PURPOSE/);
  await assert.rejects(runStructuredModelPipeline({ provider: "openai", purpose, schema, signal: new AbortController().signal,
    reserve: async () => { reservations++; }, dispatch: async () => { dispatches++; return envelope("x"); } }), /MODEL_CALL_PURPOSE/);
  assert.equal(reservations, 0); assert.equal(dispatches, 0);
});
