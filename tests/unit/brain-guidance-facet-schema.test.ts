import assert from "node:assert/strict";
import test from "node:test";
import captured from "../fixtures/brain-guidance-unrequested-facets-live.json";
import stored from "../fixtures/brain-stored-spouse-procedure.json";
import { checkedPreparedActorSelection } from "../../src/lib/brain/prepared-actor-context";
import { preparedCriterionTask } from "../../src/lib/brain/prepared-criterion-task";
import { preparedGuidanceDecision, preparedGuidanceScopeSchema } from "../../src/lib/brain/prepared-guidance-scope";
import { checkedModelOutput, serializedChatBody } from "../../src/lib/brain/model-provider";
import { modelCallBudget } from "../../src/lib/brain/model-call-budget";

const task = preparedCriterionTask({ needIndex: 1, query: "Spouse application and sponsor actions", finnishQuery: "Puolison hakemus ja perheenkokoaja" });
const questions = [captured.question];
const context = (facets = captured.selection.facets) => checkedPreparedActorSelection({ ...captured.selection, facets }, 2, task, questions).context;
const candidate = { url: stored.url, title: "Public application procedure", passages: stored.passages.map(p => p.text), retrievedAt: stored.retrievedAt };
const row = (f: number) => ({ i: 0, a: 0, r: 1, s: 1, k: 0, p: 1, u: 0, c: 0, m: 1, t: 1, f });
const response = (f: number) => ({ taskId: task.id, requestedTask: "procedure", sources: [row(f)] });

void test("exact completed live response now fails strict schema and still fails unchanged scope decoder", () => {
  const actors = context(), schema = preparedGuidanceScopeSchema(6, actors);
  assert.equal(actors.facets, 15);
  assert.deepEqual(actors.actors.map(a => a.role), ["applicant", "sponsor"]);
  assert.deepEqual(captured.scope.sources.filter(r => (r.f & ~actors.facets) !== 0).map(r => r.i), [0, 1, 3, 4]);
  // Demonstrate the previous schema accepted the same invalid bundle.
  const former = structuredClone(schema);
  const { enum: _enum, ...rangeOnly } = former.properties.sources.items.properties.f;
  void _enum;
  Object.assign(former.properties.sources.items.properties, { f: rangeOnly });
  assert.doesNotThrow(() => checkedModelOutput(former, captured.scope, "openai"));
  assert.throws(() => checkedModelOutput(schema, captured.scope, "openai"));
  const serialized = JSON.parse(serializedChatBody({ APP_ENV: "local", BRAIN_CHAT_PROVIDER: "openai", BRAIN_OPENAI_ENABLED: "true" }, [{ role: "user", content: "Offline recorded response validation" }], schema));
  assert.throws(() => checkedModelOutput(serialized.response_format.json_schema.schema, captured.scope, "openai"));
  assert.throws(() => preparedGuidanceDecision(captured.scope, candidate, actors, task, questions), /SOURCE_RANK_INVALID/);
});

void test("all 63 requested masks admit exactly their subsets through the actual output validator", () => {
  for (let requested = 1; requested <= 63; requested++) {
    const schema = preparedGuidanceScopeSchema(1, context(requested));
    for (let value = 0; value <= 63; value++) {
      if ((value & ~requested) === 0) assert.doesNotThrow(() => checkedModelOutput(schema, response(value), "openai"));
      else assert.throws(() => checkedModelOutput(schema, response(value), "openai"));
    }
    for (const value of [-1, 64, 0.5, "1", null])
      assert.throws(() => checkedModelOutput(schema, { ...response(0), sources: [{ ...row(0), f: value }] }, "openai"));
  }
});

void test("zero support stays representable but cannot become an accepted claim; sparse masks retain gaps", () => {
  const actors = context(17), schema = preparedGuidanceScopeSchema(1, actors);
  assert.deepEqual(schema.properties.sources.items.properties.f.enum, [0, 1, 16, 17]);
  assert.doesNotThrow(() => checkedModelOutput(schema, response(0), "openai"));
  const result = preparedGuidanceDecision(response(0), { ...candidate, passages: [candidate.passages[0]] }, actors, task, questions);
  assert.equal(result.candidate, null);
  assert.equal(result.support.claims.length, 0);
  assert.equal(result.coveredFacets, 0);
  assert.equal(result.diagnostics[0].kind, "rejected");
  assert.ok(result.diagnostics[0].reasons.includes("scope-mismatch"));
  assert.throws(() => context(0), /PREPARED_ACTOR_CONTEXT_INVALID/);
  // Runtime rejection remains necessary for callers/providers that bypass schema.
  assert.throws(() => preparedGuidanceDecision(response(2), { ...candidate, passages: [candidate.passages[0]] }, actors, task, questions), /SOURCE_RANK_INVALID/);
});

void test("all provider serializers retain the narrowed schema and structured request/output budgets", () => {
  const schema = preparedGuidanceScopeSchema(6, context(17));
  for (const provider of ["openai", "cloudflare", "ollama"] as const) {
    const budget = modelCallBudget(provider, "structured");
    const text = serializedChatBody({ APP_ENV: "local", BRAIN_CHAT_PROVIDER: provider, BRAIN_OPENAI_ENABLED: "true" }, [{ role: "user", content: "Offline schema serialization check" }], schema);
    const body = JSON.parse(text);
    const sent = provider === "ollama" ? body.format : body.response_format.json_schema.schema;
    assert.deepEqual(sent.properties.sources.items.properties.f.enum, [0, 1, 16, 17]);
    assert.equal(provider === "ollama" ? body.options.num_predict : body.max_completion_tokens, budget.maxCompletionTokens);
    assert.ok(Buffer.byteLength(text) <= budget.maxRequestBytes);
    assert.throws(() => serializedChatBody({ APP_ENV: "local", BRAIN_CHAT_PROVIDER: provider, BRAIN_OPENAI_ENABLED: "true" }, [{ role: "user", content: "x".repeat(budget.maxRequestBytes) }], schema), /CONTEXT_LIMIT/);
  }
});
