import test from "node:test";
import assert from "node:assert/strict";
import {
  chatRequest,
  chatContent,
  boundedModelJson,
  ollamaBase,
  modelProvider,
} from "../../src/lib/brain/model-provider";
import {
  embeddingRequest,
  embeddingVectors,
  requireEmbeddingSpace,
} from "../../src/lib/brain/embedding-contract";
const local = {
  APP_ENV: "local",
  BRAIN_CHAT_PROVIDER: "ollama",
  BRAIN_EMBEDDING_REVISION: "test-digest",
};
void test("local chat is loopback only, structured, bounded and does not send cloud secrets", () => {
  const r = chatRequest(
    { ...local, OPENAI_API_KEY: "secret", CF_AI_TOKEN: "secret" },
    [{ role: "user", content: "Hi" }],
    { type: "object" },
  );
  assert.equal(r.url, "http://127.0.0.1:11434/api/chat");
  assert.equal(r.headers.Authorization, undefined);
  assert.ok(!r.body.includes("secret"));
  const body = JSON.parse(r.body);
  assert.equal(body.think, false);
  assert.equal(body.stream, false);
  assert.equal(body.options.num_ctx, 8192);
  assert.equal(body.options.num_predict, 512);
  for (const url of [
    "http://example.com",
    "http://127.0.0.1.evil.test",
    "http://user:pass@127.0.0.1",
    "http://127.0.0.1/path",
    "http://127.0.0.1?key=x",
    "http://localhost",
  ])
    assert.throws(() => ollamaBase({ ...local, BRAIN_OLLAMA_URL: url }));
  assert.throws(() => modelProvider({ ...local, APP_ENV: "production" }));
  assert.throws(() =>
    chatRequest(local, [{ role: "user", content: "x".repeat(25000) }], {}),
  );
});
void test("cloud providers have fixed endpoints and no implicit OpenAI opt-in", () => {
  assert.throws(() =>
    chatRequest(
      { BRAIN_CHAT_PROVIDER: "openai", OPENAI_API_KEY: "test" },
      [],
      {},
    ),
  );
  const openai = chatRequest(
    {
      BRAIN_CHAT_PROVIDER: "openai",
      BRAIN_OPENAI_ENABLED: "true",
      OPENAI_API_KEY: "test",
    },
    [],
    {},
  );
  assert.equal(openai.url, "https://api.openai.com/v1/chat/completions");
  assert.equal(JSON.parse(openai.body).store, false);
  assert.equal(
    JSON.parse(openai.body).response_format.json_schema.strict,
    true,
  );
  const cf = chatRequest(
    { CF_ACCOUNT_ID: "a".repeat(32), CF_AI_TOKEN: "test" },
    [],
    {},
  );
  assert.equal(cf.provider, "cloudflare");
  assert.match(cf.url, /cloudflare.com/);
  assert.throws(() => modelProvider({ BRAIN_CHAT_PROVIDER: "other" }));
});
void test("provider output must finish, stay bounded and contain parseable JSON", async () => {
  assert.equal(
    chatContent("ollama", { done: true, message: { content: "{}" } }),
    "{}",
  );
  assert.equal(
    chatContent("openai", {
      choices: [{ finish_reason: "stop", message: { content: "{}" } }],
    }),
    "{}",
  );
  for (const raw of [
    {},
    { done: false, message: { content: "{}" } },
    { done: true, done_reason: "length", message: { content: "{}" } },
  ])
    assert.throws(() => chatContent("ollama", raw));
  assert.throws(() =>
    chatContent("openai", {
      choices: [{ finish_reason: "length", message: { content: "{}" } }],
    }),
  );
  await assert.rejects(
    boundedModelJson(new Response("x".repeat(100)), 20),
    /OUTPUT_LIMIT/,
  );
  await assert.rejects(
    boundedModelJson(new Response("{}", { status: 503 })),
    /PROVIDER/,
  );
});
void test("CPU embeddings preserve inputs, use retrieval prefixes and separate vector spaces", () => {
  const r = embeddingRequest(local, ["population"], "query"),
    body = JSON.parse(r.body);
  assert.equal(body.options.num_gpu, 0);
  assert.equal(body.truncate, false);
  assert.match(body.input[0], /^task: search result/);
  assert.match(
    JSON.parse(embeddingRequest(local, ["population"], "document").body)
      .input[0],
    /^title: none/,
  );
  assert.throws(() => embeddingRequest(local, ["x".repeat(3001)], "query"));
  assert.throws(() => embeddingRequest(local, [], "query"));
  assert.throws(() =>
    embeddingRequest(
      { ...local, BRAIN_EMBEDDING_PROVIDER: "openai" },
      ["x"],
      "query",
    ),
  );
  assert.throws(() =>
    embeddingRequest(
      { ...local, BRAIN_EMBEDDING_REVISION: "" },
      ["x"],
      "query",
    ),
  );
  assert.throws(
    () => requireEmbeddingSpace(r.space, r.space + "changed"),
    /REINDEX_REQUIRED/,
  );
});
void test("embedding responses reject bad dimensions, nonfinite and duplicate indices", () => {
  assert.deepEqual(embeddingVectors("ollama", { embeddings: [[1, 2]] }, 1, 2), [
    [1, 2],
  ]);
  assert.deepEqual(
    embeddingVectors(
      "openai",
      {
        data: [
          { index: 1, embedding: [3, 4] },
          { index: 0, embedding: [1, 2] },
        ],
      },
      2,
      2,
    ),
    [
      [1, 2],
      [3, 4],
    ],
  );
  for (const embeddings of [
    [[1]],
    [[NaN, 1]],
    [[0, 0]],
    [
      [1, 2],
      [3, 4],
    ],
  ])
    assert.throws(() => embeddingVectors("ollama", { embeddings }, 1, 2));
  assert.throws(() =>
    embeddingVectors(
      "openai",
      {
        data: [
          { index: 0, embedding: [1, 2] },
          { index: 0, embedding: [1, 2] },
        ],
      },
      2,
      2,
    ),
  );
  assert.throws(() =>
    embeddingVectors(
      "cloudflare",
      { success: false, result: { data: [[1, 2]] } },
      1,
      2,
    ),
  );
});

void test("recognized municipality names cannot silently route to another valid code", async () => {
  const { checkedChatPlan, placeMentions } =
    await import("../../src/lib/brain/place-mentions");
  for (const name of ["Jyväskylä", "jyvaskyla", "Ювяскюля", "Jyväskylän"]) {
    assert.deepEqual(placeMentions(`population ${name} 2025`), ["KU179"]);
    assert.equal(
      checkedChatPlan({ topic: "population", areas: ["KU178"], year: "2025" }, [
        { role: "user", content: `population ${name} 2025` },
      ]).topic,
      "clarify",
    );
  }
});

void test("local model review is allowlisted and retains small default", () => {
  const request = (extra: Record<string, string>) =>
    JSON.parse(chatRequest({ ...local, ...extra }, [], {}).body);
  assert.equal(request({}).model, "qwen3.5:4b");
  assert.equal(
    request({ BRAIN_OLLAMA_MODEL: "qwen3.5:9b-q4_K_M" }).model,
    "qwen3.5:9b-q4_K_M",
  );
  assert.throws(() => request({ BRAIN_OLLAMA_MODEL: "remote-model:cloud" }));
});
