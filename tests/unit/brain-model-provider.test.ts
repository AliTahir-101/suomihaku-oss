import test from "node:test";
import assert from "node:assert/strict";
import {
  chatRequest,
  explicitSchemaTypes,
  checkedModelOutput,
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
    { ...local, OPENAI_API_KEY: "fixture-cloud-credential-7f82", CF_AI_TOKEN: "fixture-cloud-credential-7f82" },
    [{ role: "user", content: "Hi" }],
    { type: "object" },
  );
  assert.equal(r.url, "http://127.0.0.1:11434/api/chat");
  assert.equal(r.headers.Authorization, undefined);
  assert.ok(!r.body.includes("fixture-cloud-credential-7f82"));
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
  assert.equal(JSON.parse(openai.body).model, "gpt-6-luna");
  assert.equal(JSON.parse(openai.body).reasoning_effort, "none");
  assert.equal(JSON.parse(openai.body).max_completion_tokens, 1024);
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

void test("production model pair pins GLM low reasoning and Qwen query/document protocol", () => {
 const env = { APP_ENV: "production", CF_ACCOUNT_ID: "a".repeat(32), CF_AI_TOKEN: "test", BRAIN_EMBEDDING_PROVIDER: "cloudflare", BRAIN_REMOTE_EMBEDDINGS_ENABLED: "true", BRAIN_EMBEDDING_REVISION: "provider-qualified-20261023" };
 const chat = JSON.parse(chatRequest(env, [{role:"user",content:"Question"}], {type:"object"}).body);
 assert.equal(chat.model, "@cf/zai-org/glm-5.3-flash");
 assert.equal(chat.reasoning_effort,"low");
 assert.equal(chat.chat_template_kwargs,undefined);
 assert.equal(chat.store,false);
 assert.equal(chat.response_format.json_schema.strict,true);
 const q=embeddingRequest(env,["Question"],"query"), d=embeddingRequest(env,["Passage"],"document");
 assert.equal(q.dimensions,1024);
 assert.match(q.url,/qwen3-embedding-0\.6b$/);
 assert.deepEqual(JSON.parse(q.body).queries,["Question"]);
 assert.equal(typeof JSON.parse(q.body).instruction,"string");
 assert.deepEqual(JSON.parse(d.body),{documents:["Passage"]});
 assert.equal(q.space,d.space);
 assert.match(q.space,/qwen-query-document-v1$/);
 assert.throws(()=>requireEmbeddingSpace(q.space,embeddingRequest(local,["x"],"query").space),/REINDEX_REQUIRED/);
 assert.throws(()=>embeddingVectors("cloudflare",{success:true,result:{data:[Array(768).fill(1)]}},1,1024),/EMBEDDING_RESPONSE/);
});

void test("OpenAI schema dialect adds equivalent types and moves uniqueness to server validation",()=>{
 const schema={type:"object",properties:{version:{const:7},mode:{enum:["a","b"]},ids:{type:"array",uniqueItems:true,maxItems:2,items:{enum:["x","y"]}}}};
 const before=JSON.stringify(schema),converted=explicitSchemaTypes(schema);
 assert.deepEqual(converted,{type:"object",properties:{version:{const:7,type:"integer"},mode:{enum:["a","b"],type:"string"},ids:{type:"array",maxItems:2,items:{enum:["x","y"],type:"string"}}}});
 assert.equal(JSON.stringify(schema),before);
});

void test("server rejects nested duplicates including reordered object keys",()=>{
 const schema={type:"object",properties:{rows:{type:"array",items:{type:"object",properties:{ids:{type:"array",uniqueItems:true}}}}}};
 assert.throws(()=>checkedModelOutput(schema,{rows:[{ids:["x","x"]}]}),/MODEL_SCHEMA_INVALID/);
 assert.throws(()=>checkedModelOutput(schema,{rows:[{ids:[{a:1,b:2},{b:2,a:1}]}]}),/MODEL_SCHEMA_INVALID/);
 const valid={rows:[{ids:["x","y"]}]};assert.equal(checkedModelOutput(schema,valid),valid);
 assert.throws(()=>explicitSchemaTypes({oneOf:[{type:"array",uniqueItems:true}]}),/OPENAI_SCHEMA_KEYWORD/);
 const propertyNames={type:"object",properties:{uniqueItems:{type:"boolean"},enum:{type:"string"}}};assert.deepEqual(explicitSchemaTypes(propertyNames),propertyNames);
});
import {openaiResponseSchema} from "../../src/lib/brain/openai-schema";
import {answerDocumentSchema} from "../../src/lib/brain/evidence-answer";
void test("OpenAI keeps original union, citation, length and object constraints after wire conversion",()=>{
 const schema={anyOf:[{type:"object",additionalProperties:false,required:["valid","issues"],properties:{valid:{const:true},issues:{type:"array",maxItems:0}}},{type:"object",additionalProperties:false,required:["valid","issues"],properties:{valid:{const:false},issues:{type:"array",minItems:1,maxItems:2,uniqueItems:true,items:{type:"string",minLength:1,maxLength:10}}}}]};
 const wire=openaiResponseSchema(schema) as {type:string;required:string[]};assert.equal(wire.type,"object");assert.deepEqual(wire.required,["result"]);
 assert.deepEqual(checkedModelOutput(schema,{result:{valid:true,issues:[]}}),{valid:true,issues:[]});
 for(const result of [{valid:true,issues:["bad"]},{valid:false,issues:[]},{valid:false,issues:["same","same"]},{valid:false,issues:["x"],extra:true}])assert.throws(()=>checkedModelOutput(schema,{result}),/MODEL_SCHEMA_INVALID/);
 assert.throws(()=>checkedModelOutput(schema,{result:{valid:true,issues:[]},extra:true}));
 assert.doesNotThrow(()=>openaiResponseSchema(answerDocumentSchema));
 const valid={coverage:"complete",blocks:[{kind:"paragraph",headers:[],rows:[{cells:["Text"],evidence:[1]}]}]};
 assert.equal(checkedModelOutput(answerDocumentSchema,valid),valid);
 for(const evidence of [[1,1],[0],[9]])assert.throws(()=>checkedModelOutput(answerDocumentSchema,{...valid,blocks:[{kind:"paragraph",headers:[],rows:[{cells:["Text"],evidence}]}]}));
});

void test("private Luna release keeps thinking off and production corpus/security boundaries", async () => {
 const {readFile}=await import("node:fs/promises");

 const text=await readFile("wrangler.production.jsonc","utf8"); const config=JSON.parse(text.replace(/,\s*([}\]])/g,"$1"));
 const env={...config.vars,OPENAI_API_KEY:"fixture",CF_AI_TOKEN:"fixture"};
 assert.equal(env.BRAIN_PUBLIC_CHAT_ENABLED,"false");
 assert.equal(env.BRAIN_ADMIN_CHAT_ENABLED,"true");
 assert.equal(env.BRAIN_CHAT_PROVIDER,"openai");
 assert.equal(env.BRAIN_EMBEDDING_PROVIDER,"cloudflare");
 assert.equal(env.BRAIN_PREPARED_GENERATION,"qwen-29f01a7a7f2a4b5e2a68e95a");
 assert.equal(env.BRAIN_PREPARATION_ID,"2d8c28fd3e4cdb5f5c34fff0");
 const request=chatRequest(env,[],{type:"object",additionalProperties:false,required:["ok"],properties:{ok:{type:"boolean"}}});
 const body=JSON.parse(request.body);
 assert.equal(request.url,"https://api.openai.com/v1/chat/completions");
 assert.equal(body.model,"gpt-6-luna");
 assert.equal(body.reasoning_effort,"none");
 assert.equal(body.store,false);
 assert.equal(body.max_completion_tokens,1024);
 assert.equal(Object.hasOwn(config.vars,"OPENAI_API_KEY"),false);
});
