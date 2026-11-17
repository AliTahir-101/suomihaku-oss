import test from "node:test";
import assert from "node:assert/strict";
import captured from "../fixtures/brain-prepared-duplicate-passage-ids.json";
import { preparedPassageScopeCandidates, checkedPreparedPassageBundle, preparedPassageScopeSchema } from "../../src/lib/brain/prepared-passage-scope";
import { passageScopeCandidates, passageScopeSchema } from "../../src/lib/brain/source-passage-scope";
import { preparedCriterionScopeResult, preparedCriterionScopeSchema } from "../../src/lib/brain/prepared-criterion-task";
import { selectPreparedCriterionEvidence } from "../../src/lib/brain/prepared-source-selection";
import { preparedSourceContext } from "../../src/lib/brain/prepared-source-context";
import { checkedModelOutput } from "../../src/lib/brain/openai-schema";
import { chatRequest } from "../../src/lib/brain/model-provider";
import type { PreparedProviders } from "../../src/lib/brain/prepared-session";
import { guidanceWire } from "../fixtures/brain-guidance-wire";

const candidate = captured.candidate, questions = captured.originalQuestions, task = captured.task;
const schema = preparedCriterionScopeSchema(preparedPassageScopeSchema(candidate.passages.length, questions), task);
const correctedIdControl = () => ({ ...structuredClone(captured.verdict), sources: captured.verdict.sources.map((row, id) => ({ ...row, id })) });
const actorSelection = () => ({ ids: [0],intent:"fact",facets:32,personalEligibility:false,requestedActors: captured.verdict.requestedActors.map(actor => ({ ...actor,requestQuote:actor.requestQuote.slice(0,12),questionIndex:0,role:"self" })) });
const boundControl = (duplicateIds = false) => { const { requestedActors: _actors, ...value } = correctedIdControl(); void _actors; return guidanceWire({ ...value, taskId: task.id, sources: value.sources.map(row => ({id:duplicateIds?0:row.id,actor:`${task.id}:a0`,recipient:"none",as:"self",kind:row.evidenceKind,applies:row.applicability,audience:row.evidenceAudience,conflict:row.conflict,match:row.scopeMatches,mode:"case",facets:row.scopeMatches?32:0})) }); };
const projected = (raw: unknown) => preparedCriterionScopeResult(checkedModelOutput(schema, raw), task, true);
const signal = () => AbortSignal.timeout(5000);
const embed: PreparedProviders["embed"] = async () => { throw Error("NO_REAL_EMBEDDING"); };

void test("flat prepared mapper preserves every passage byte, ID and order without a second ID", () => {
  const before = structuredClone(candidate), mapped = preparedPassageScopeCandidates(candidate);
  assert.deepEqual(mapped, candidate.passages.map((text, id) => ({ id, url: candidate.url, title: candidate.title, text })));
  assert.ok(mapped.every(row => Object.keys(row).sort().join() === "id,text,title,url"));
  assert.deepEqual(candidate, before);
  mapped[0].text = "changed detached item";
  assert.equal(candidate.passages[0], before.passages[0]);
});
void test("legacy nested mapper and both response schemas remain unchanged", () => {
  assert.deepEqual(passageScopeCandidates(candidate), candidate.passages.map((text, id) => ({ id, url: candidate.url, title: candidate.title, passages: [{ id: 0, text }] })));
  assert.equal(Object.hasOwn(passageScopeSchema(6).properties.sources.items.properties, "supportingPassage"), true);
  assert.equal(Object.hasOwn(preparedPassageScopeSchema(6, questions).properties.sources.items.properties, "supportingPassage"), false);
});
void test("flat mapper inherits exact count, blank-passage and UTF8 bounds", () => {
  for (const passages of [[], Array(7).fill("x"), [" "], ["ä".repeat(6001)]]) {
    const value = { ...candidate, passages };
    assert.throws(() => passageScopeCandidates(value), /SOURCE_PASSAGE_BOUND/);
    assert.throws(() => preparedPassageScopeCandidates(value), /SOURCE_PASSAGE_BOUND/);
  }
  for (const passages of [["ä".repeat(6000)], Array(6).fill("x".repeat(2000))]) {
    const value = { ...candidate, passages };
    assert.equal(preparedPassageScopeCandidates(value).length, passages.length);
  }
});
void test("captured controlled duplicate-ID verdict still fails without retroactive ID repair", () => {
  assert.equal(captured.classification, "CONTROLLED_PUBLIC_SCOPE_REPLAY_NOT_HISTORICAL_RAW_OUTPUT");
  assert.deepEqual(captured.verdict.sources.map(row => row.id), [0, 0, 0, 0, 0, 0]);
  const before = structuredClone(captured.verdict);
  assert.throws(() => checkedPreparedPassageBundle(projected(captured.verdict), candidate, questions), /SOURCE_RANK_INVALID/);
  assert.deepEqual(captured.verdict, before);
});
void test("hypothetical correct-ID control preserves the same semantic flags and accepts only identity facts", () => {
  // Test-only control, not a runtime repair or another model verdict.
  const control = correctedIdControl();
  control.sources.forEach((row, id) => assert.deepEqual({ ...row, id: 0 }, captured.verdict.sources[id]));
  const result = checkedPreparedPassageBundle(projected(control), candidate, questions);
  assert.deepEqual(result?.passages, [candidate.passages[0]]);
});
void test("anchored criterion path actually sends flat IDs, retains task binding and uses two calls", async () => {
  const context = preparedSourceContext([{ role: "user", content: questions[0] }], task.query);
  let calls = 0;
  const result = await selectPreparedCriterionEvidence([candidate], context, [task.query, task.finnishQuery], signal(), { embed, generate: async (system, messages, actualSchema) => {
    calls++; const input = JSON.parse(messages[0].content);
    if (calls === 1) return checkedModelOutput(actualSchema, actorSelection());
    assert.deepEqual(input.candidates, preparedPassageScopeCandidates(candidate));
    assert.deepEqual(input.retrievalTask, task);
    assert.ok(system.includes("Return one row per passage ID"));
    const request = chatRequest({ BRAIN_CHAT_PROVIDER: "openai", BRAIN_OPENAI_ENABLED: "true", OPENAI_API_KEY: "offline-placeholder" }, [{ role: "system", content: system }, ...messages], actualSchema);
    assert.ok(Buffer.byteLength(request.body) <= 32768); assert.equal("max_completion_tokens" in JSON.parse(request.body), false);
    return checkedModelOutput(actualSchema, boundControl());
  } }, task);
  assert.equal(calls, 2); assert.deepEqual(result[0].passages, [candidate.passages[0]]);
});
void test("actual selector still rejects captured duplicate IDs instead of returning or retrying evidence", async () => {
  const context = preparedSourceContext([{ role: "user", content: questions[0] }], task.query);
  let calls = 0;
  await assert.rejects(selectPreparedCriterionEvidence([candidate], context, [task.query], signal(), { embed, generate: async (_s, _m, actualSchema) => checkedModelOutput(actualSchema, ++calls === 1 ? actorSelection() : boundControl(true)) }, task), /SOURCE_RANK_INVALID/);
  assert.equal(calls, 2);
});
void test("privacy-filtered unanchored path still sends the exact legacy nested payload", async () => {
  const context = preparedSourceContext([{ role: "user", content: "My account is private@example.fi" }], task.query);
  assert.equal(context.scopeStatus, "unavailable"); let calls = 0;
  const found = await selectPreparedCriterionEvidence([candidate], context, [task.query], signal(), { embed, generate: async (_s, messages, actualSchema) => {
    if (++calls === 1) return checkedModelOutput(actualSchema, { ids: [0] });
    const input = JSON.parse(messages[0].content);
    assert.deepEqual(input.candidates, passageScopeCandidates(candidate));
    assert.equal(Object.hasOwn((actualSchema as { properties: object }).properties, "requestedActors"), false);
    const control = correctedIdControl();
    return checkedModelOutput(actualSchema, { taskId: task.id, requestedAudience: "individual", requestedScope: "Kela card identity", requestedTask: "fact", sources: control.sources.map(({ actorId: _unused, ...row }) => { void _unused; return { ...row, supportingPassage: row.scopeMatches ? 0 : -1 }; }) });
  } }, task);
  assert.equal(calls, 2); assert.deepEqual(found[0].passages, [candidate.passages[0]]);
});
void test("flat prepared input does not weaken actor separation, unknown actor or task scope checks", () => {
  const original = ["Explain my application and my employer contribution."];
  const multi = { ...candidate, passages: ["Individual applies.", "Employer supplies information.", "Unrelated benefit."] };
  const rows = [{ id: 0, actorId: 0, evidenceAudience: "individual" }, { id: 1, actorId: 1, evidenceAudience: "employer" }, { id: 2, actorId: 0, evidenceAudience: "individual" }].map(row => ({ ...row, evidenceScope: "Synthetic actor procedure", evidenceKind: "substantive", applicability: "direct", conflict: "none", scopeMatches: true }));
  const value = { requestedActors: [{ audience: "individual", requestQuote: "my application" }, { audience: "employer", requestQuote: "my employer contribution" }], requestedTask: "procedure", sources: rows };
  assert.deepEqual(preparedPassageScopeCandidates(multi).map(row => row.id), [0, 1, 2]);
  value.sources[1].actorId = 0; value.sources[2].scopeMatches = false;
  assert.deepEqual(checkedPreparedPassageBundle(value, multi, original)?.passages, [multi.passages[0]]);
  const unknown = { ...value, requestedActors: [{ audience: "unknown", requestQuote: "my application" }], sources: rows.map(row => ({ ...row, actorId: 0, evidenceAudience: "general" })) };
  assert.equal(checkedPreparedPassageBundle(unknown, multi, original), null);
});
