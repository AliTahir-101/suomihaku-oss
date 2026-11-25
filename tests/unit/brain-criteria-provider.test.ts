import test from "node:test";
import assert from "node:assert/strict";
import { structuredChat } from "../../src/lib/brain/chat-provider";
void test("non-production chat providers never dispatch and production calls carry no output cap", async () => {
  const keys = ["APP_ENV", "BRAIN_CHAT_PROVIDER", "BRAIN_OLLAMA_URL", "BRAIN_OLLAMA_MODEL", "BRAIN_OPENAI_ENABLED", "OPENAI_API_KEY"];
  const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  const original = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async (_input, init) => {
      calls++;
      const body = JSON.parse(String(init?.body));
      assert.equal(body.model, "gpt-6-luna");
      assert.equal("max_completion_tokens" in body, false);
      return Response.json({ choices: [{ finish_reason: "stop", message: { content: "{}" } }] });
    };
    for (const env of [
      { APP_ENV: "local", BRAIN_CHAT_PROVIDER: "ollama", BRAIN_OLLAMA_URL: "http://127.0.0.1:11434", BRAIN_OLLAMA_MODEL: "qwen3.5:9b-q4_K_M" },
      { APP_ENV: "local", BRAIN_CHAT_PROVIDER: "cloudflare" },
    ]) {
      Object.assign(process.env, env);
      await assert.rejects(() => structuredChat("Plan", [], {}, AbortSignal.timeout(1000), true, 1024), /PROVIDER_CONFIG/);
    }
    assert.equal(calls, 0);
    Object.assign(process.env, { APP_ENV: "local", BRAIN_CHAT_PROVIDER: "openai", BRAIN_OPENAI_ENABLED: "true", OPENAI_API_KEY: "offline-placeholder" });
    assert.deepEqual(await structuredChat("Plan", [], { type: "object" }, AbortSignal.timeout(1000), true, 1024), {});
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = original;
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
});
