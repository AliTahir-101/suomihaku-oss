import test from "node:test";
import assert from "node:assert/strict";
import { structuredChat } from "../../src/lib/brain/chat-provider";
void test("larger prototype plan output is local-only and never reserves paid calls", async () => {
  const keys = [
    "APP_ENV",
    "BRAIN_CHAT_PROVIDER",
    "BRAIN_OLLAMA_URL",
    "BRAIN_OLLAMA_MODEL",
    "CF_ACCOUNT_ID",
    "CF_AI_TOKEN",
  ];
  const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  const original = globalThis.fetch;
  let calls = 0;
  try {
    Object.assign(process.env, {
      APP_ENV: "local",
      BRAIN_CHAT_PROVIDER: "ollama",
      BRAIN_OLLAMA_URL: "http://127.0.0.1:11434",
      BRAIN_OLLAMA_MODEL: "qwen3.5:9b-q4_K_M",
    });
    globalThis.fetch = async (_input, init) => {
      calls++;
      assert.equal(JSON.parse(String(init?.body)).options.num_predict, 1024);
      return Response.json({ done: true, message: { content: "{}" } });
    };
    await structuredChat("Plan", [], {}, AbortSignal.timeout(1000), true, 1024);
    Object.assign(process.env, {
      BRAIN_CHAT_PROVIDER: "cloudflare",
      CF_ACCOUNT_ID: "a".repeat(32),
      CF_AI_TOKEN: "fixture",
    });
    await assert.rejects(
      () =>
        structuredChat("Plan", [], {}, AbortSignal.timeout(1000), true, 1024),
      /LOCAL_OUTPUT_BUDGET/,
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = original;
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
});
