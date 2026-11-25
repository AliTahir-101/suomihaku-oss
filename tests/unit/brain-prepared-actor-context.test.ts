import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import captured from "../fixtures/brain-prepared-duplicate-passage-ids.json";
import { checkedPreparedActorContext, checkedPreparedActorSelection, preparedActorSelectionSchema } from "../../src/lib/brain/prepared-actor-context";
import { checkedPreparedPassageBundle, preparedBoundPassageDecision, preparedBoundPassageScopeSchema, type PreparedPassageBindingDiagnostic } from "../../src/lib/brain/prepared-passage-scope";
import { selectPreparedCriterionEvidence } from "../../src/lib/brain/prepared-source-selection";
import { preparedSourceContext } from "../../src/lib/brain/prepared-source-context";
import { checkedModelOutput } from "../../src/lib/brain/openai-schema";
import { chatRequest } from "../../src/lib/brain/model-provider";
import { checkedEvidenceDiagnostic, createEvidenceDiagnosticRecorder, evidenceDiagnosticLimits, recordScope } from "../../src/lib/brain/answer-evidence-diagnostics";
import { createSearchProfile } from "../../src/lib/brain/search-profile";
import { guidanceWire } from "../fixtures/brain-guidance-wire";
import type { PreparedProviders } from "../../src/lib/brain/prepared-session";

const qs = captured.originalQuestions, candidate = captured.candidate, task = captured.task;
const quote = "Onko Kela-kortti virallinen henkilöllisyystodistus?";
const selection = (audience = "individual", requestQuote = quote) => ({ ids: [0], requestedActors: [{ audience, questionIndex: 0, requestQuote }] });
const context = (audience = "individual") => checkedPreparedActorSelection(selection(audience), 1, task, qs).context;
const verdict = () => ({ taskId: task.id, requestedTask: "fact", sources: captured.verdict.sources.map((row, id) => ({ ...row, id, actorId: "c1:a0" })) });
const signal = () => AbortSignal.timeout(5000);
const embed: PreparedProviders["embed"] = async () => { throw Error("NO_REAL_EMBEDDING"); };
const good = () => preparedBoundPassageDecision(verdict(), candidate, context(), task, qs);

void test("selection produces detached criterion IDs and validates exact original span/question provenance", () => {
  const raw = selection(), questions = [...qs], c = checkedPreparedActorSelection(raw, 1, task, questions).context;
  raw.requestedActors[0].audience = "employer"; questions[0] = "changed";
  assert.deepEqual(c.actors[0], { id: "c1:a0", ordinal: 0, audience: "individual", questionIndex: 0, requestQuote: quote });
  assert.ok(Object.isFrozen(c) && Object.isFrozen(c.task) && Object.isFrozen(c.questions) && Object.isFrozen(c.actors[0]));
  for (const edit of [{ ...selection(), extra: "PRIVATE" }, { ids: [0], requestedActors: [{ ...selection().requestedActors[0], questionIndex: 1 }] }, selection("individual", "source-only words"), { ids: [0], requestedActors: [] }]) assert.throws(() => checkedPreparedActorSelection(edit, 1, task, qs));
  assert.throws(() => checkedPreparedActorContext({ ...c }, task, qs));
  assert.throws(() => checkedPreparedActorContext(c, { ...task, id: "c2" }, qs));
  assert.throws(() => checkedPreparedActorContext(c, { ...task, query: "Another task" }, qs));
  assert.throws(() => checkedPreparedActorContext(c, task, ["another original question"]));
});

void test("actor projection rejects getters, malformed arrays, overbounds and coercion without inspection", () => {
  let reads = 0; const raw = selection(); Object.defineProperty(raw, "requestedActors", { enumerable: true, get() { reads++; throw Error("PRIVATE"); } });
  assert.throws(() => checkedPreparedActorSelection(raw, 1, task, qs)); assert.equal(reads, 0);
  for (const raw of [{ ...selection(), ids: [0, 0] }, { ids: [0], requestedActors: [{ ...selection().requestedActors[0], audience: ["individual"] }] }, { ids: [0], requestedActors: Array(3).fill(selection().requestedActors[0]) }]) assert.throws(() => checkedPreparedActorSelection(raw, 1, task, qs));
  assert.throws(() => preparedActorSelectionSchema(1, ["q".repeat(2049)]));
  assert.throws(() => preparedActorSelectionSchema(1, Array(5).fill("question")));
});

void test("retained F1 negative fact with compatible actor remains supported, an already-passing baseline control", () => {
  const c = context(), result = preparedBoundPassageDecision(verdict(), candidate, c, task, qs);
  assert.equal(result.kind, "accepted"); if (result.kind !== "accepted") return;
  assert.deepEqual(result.candidate.passages, [candidate.passages[0]]);
  assert.equal(createHash("sha256").update(result.candidate.passages[0]).digest("hex"), "5bf5b5887e77c3861b7260228737487fcb72a51f5e4ddcda785134ac0a75d16f");
  assert.match(result.candidate.passages[0], /ei ole virallinen henkilöllisyystodistus/);
  assert.deepEqual(result.diagnostics[0], { id: 0, kind: "accepted", reasons: [], actorOrdinal: 0, bound: true, actorAudience: "individual", requestedTask: "fact" });
  const { taskId: _taskId, ...legacy } = structuredClone(captured.verdict); void _taskId;
  const old = { ...legacy, sources: captured.verdict.sources.map((row, id) => ({ ...row, id })) };
  assert.deepEqual(checkedPreparedPassageBundle(old, candidate, qs)?.passages, result.candidate.passages);
});

void test("baseline permits page-local actor table redefinition; bound contract rejects that otherwise schema-valid swap", () => {
  const old = { requestedActors: [{ audience: "employer", requestQuote: quote }], requestedTask: "fact", sources: captured.verdict.sources.map((row, id) => ({ ...row, id, actorId: 0, evidenceAudience: "employer" })) };
  // Old scope can choose its own actor table. This is a contract counterexample,
  // NOT a reconstruction of the historical unlogged actor values.
  assert.ok(checkedPreparedPassageBundle(old, candidate, qs));
  const selected = context();
  assert.equal(preparedBoundPassageDecision({ ...old, taskId: "c1" }, candidate, selected, task, qs).kind, "invalid-contract");
  const swapped = verdict(); swapped.sources[0].evidenceAudience = "employer";
  const result = preparedBoundPassageDecision(swapped, candidate, selected, task, qs);
  assert.equal(result.kind, "rejected"); assert.deepEqual(result.diagnostics[0].reasons, ["audience-incompatible"]);
  assert.equal(Object.hasOwn(preparedBoundPassageScopeSchema(6, selected).properties, "requestedActors"), false);
});

void test("actual production generate branch passes one selected context to every scope with no extra call or rebinding", async () => {
  const originals = preparedSourceContext([{ role: "user", content: qs[0] }], task.query), bodies: string[] = [], raw = selection(); let calls = 0;
  const result = await selectPreparedCriterionEvidence([candidate], originals, [task.query], signal(), { embed, generate: async (system, messages, schema) => {
    calls++; bodies.push(JSON.stringify({ system, messages, schema }));
    const request = chatRequest({ BRAIN_CHAT_PROVIDER: "openai", BRAIN_OPENAI_ENABLED: "true", OPENAI_API_KEY: "offline-placeholder" }, [{ role: "system", content: system }, ...messages], schema);
    assert.ok(Buffer.byteLength(request.body) <= 32768); assert.equal("max_completion_tokens" in JSON.parse(request.body), false);
    if (calls === 1) return checkedModelOutput(schema, {...raw,intent:"fact",facets:32,personalEligibility:false,requestedActors:raw.requestedActors.map(a=>({...a,requestQuote:"Kela-kortti",role:"self"}))});
    raw.requestedActors[0].audience = "employer";
    const input = JSON.parse(messages[0].content);
    assert.equal(input.actorContext.criterionId, "c1"); assert.equal(input.actorContext.actors[0].id, "c1:a0"); assert.equal(input.actorContext.actors[0].audience, "individual");
    assert.equal(input.originalQuestion, originals.scope.originalQuery); assert.deepEqual(input.previousAndCurrentQuestions, qs);
    assert.match(system, /reject an incorrect proposal/); assert.match(system, /newest original USER/);
    return checkedModelOutput(schema,guidanceWire({taskId:task.id,requestedTask:"fact",sources:verdict().sources.map(r=>({id:r.id,actor:r.actorId,recipient:"none",as:"self",kind:r.evidenceKind,applies:r.applicability,audience:r.evidenceAudience,conflict:r.conflict,match:r.scopeMatches,mode:"case",facets:r.scopeMatches?32:0}))}));
  } }, task);
  assert.equal(calls, 2); assert.deepEqual(result[0].passages, [candidate.passages[0]]); assert.equal(result[0].scopeVerified, true); assert.equal(bodies.length, 2);
});

void test("real selector refuses a second-call legacy actor table instead of silently accepting, retrying or defaulting it", async () => {
  let calls = 0; const old = { ...structuredClone(captured.verdict), taskId: "c1", sources: captured.verdict.sources.map((row, id) => ({ ...row, id })) };
  await assert.rejects(selectPreparedCriterionEvidence([candidate], preparedSourceContext([{ role: "user", content: qs[0] }], task.query), [task.query], signal(), { embed, generate: async () => ++calls === 1 ? selection() : old }, task), /SOURCE_RANK_INVALID/);
  assert.equal(calls, 2);
});

void test("unknown/unbound/general/employer and malformed IDs never become the selected individual by default", () => {
  for (const [audience, reason] of [["unknown", "actor-unknown"], ["general", "audience-incompatible"], ["employer", "audience-incompatible"]]) {
    const r = preparedBoundPassageDecision(verdict(), candidate, context(audience), task, qs); assert.equal(r.kind, "rejected"); assert.ok(r.diagnostics[0].reasons.includes(reason as "actor-unknown" | "audience-incompatible"));
  }
  const unknownGeneral = verdict(); unknownGeneral.sources[0].evidenceAudience = "general";
  assert.equal(preparedBoundPassageDecision(unknownGeneral, candidate, context("unknown"), task, qs).kind, "rejected");
  const unbound = verdict(); unbound.sources[0].actorId = "unbound";
  const r = preparedBoundPassageDecision(unbound, candidate, context(), task, qs); assert.equal(r.kind, "rejected"); assert.deepEqual(r.diagnostics[0].reasons, ["actor-unbound"]);
  for (const id of ["c2:a0", "c1:a1", "0"]) { const v = verdict(); v.sources[0].actorId = id; assert.equal(preparedBoundPassageDecision(v, candidate, context(), task, qs).kind, "invalid-contract"); }
});

void test("wrong but valid proposed contexts may be vetoed by scope; task, latest negation and original anchors remain authoritative", () => {
  const questions = ["Explain my employer steps.", "I am applying myself now. Do not explain employer steps."], changedTask = { ...task, query: "Individual application" };
  const c = checkedPreparedActorSelection({ ids: [0], requestedActors: [{ audience: "employer", questionIndex: 0, requestQuote: "my employer steps" }] }, 1, changedTask, questions).context;
  const v = verdict(); v.sources[0].scopeMatches = false; v.sources[0].conflict = "audience";
  const r = preparedBoundPassageDecision(v, candidate, c, changedTask, questions);
  assert.equal(r.kind, "rejected"); assert.ok(r.diagnostics[0].reasons.includes("scope-mismatch"));
  const wrongTask = { ...verdict(), taskId: "c2" }; assert.equal(preparedBoundPassageDecision(wrongTask, candidate, context(), task, qs).kind, "invalid-contract");
});

void test("multi-actor bindings are explicit, separate and cannot be unioned or moved to another role", () => {
  const questions = ["Explain my application and employer tasks."], c = checkedPreparedActorSelection({ ids: [0], requestedActors: [{ audience: "individual", questionIndex: 0, requestQuote: "my application" }, { audience: "employer", questionIndex: 0, requestQuote: "employer tasks" }] }, 1, task, questions).context;
  const item = { ...candidate, passages: ["Individual submits application.", "Employer supplies terms."] }, base = verdict().sources[0];
  const value = { taskId: "c1", requestedTask: "procedure", sources: [{ ...base, id: 0, actorId: "c1:a0", evidenceAudience: "individual" }, { ...base, id: 1, actorId: "c1:a1", evidenceAudience: "employer" }] };
  const good = preparedBoundPassageDecision(value, item, c, task, questions); assert.equal(good.kind, "accepted"); if (good.kind === "accepted") assert.deepEqual(good.candidate.passages, item.passages);
  value.sources[1].actorId = "c1:a0"; const wrong = preparedBoundPassageDecision(value, item, c, task, questions); if (wrong.kind !== "accepted") assert.fail(); assert.deepEqual(wrong.candidate.passages, [item.passages[0]]);
});

void test("all old substantive/conflict/applicability and conditional-task vetoes stay in force", () => {
  for (const edit of [{ evidenceKind: "navigation" }, { conflict: "subject" }, { scopeMatches: false }, { applicability: "unestablished" }]) { const v = verdict(); Object.assign(v.sources[0], edit); assert.equal(preparedBoundPassageDecision(v, candidate, context(), task, qs).kind, "rejected"); }
  const v = verdict(); v.sources[0].applicability = "conditional-answer"; v.requestedTask = "procedure";
  assert.equal(preparedBoundPassageDecision(v, candidate, context(), task, qs).kind, "rejected");
  v.requestedTask = "conditions"; assert.equal(preparedBoundPassageDecision(v, candidate, context(), task, qs).kind, "accepted");
  const malformed = verdict(); Object.assign(malformed.sources[5], { privateField: "PRIVATE" }); assert.equal(preparedBoundPassageDecision(malformed, candidate, context(), task, qs).kind, "invalid-contract");
});

void test("closed bound/rejection metadata is logged without original spans, model text or actor IDs", () => {
  const r = good(); assert.notEqual(r.kind, "invalid-contract"); const events: unknown[] = [];
  recordScope(e => events.push(e), 1, candidate, verdict(), r.diagnostics);
  const text = JSON.stringify(events), event = events[0] as { judgements: { binding: { disposition: string; actorAudience: string } }[] };
  assert.equal(event.judgements[0].binding.disposition, "accepted"); assert.equal(event.judgements[0].binding.actorAudience, "individual");
  assert.equal(text.includes(quote), false); assert.equal(text.includes("c1:a0"), false); assert.equal(text.includes("Kela-kortti"), false);
  const poison = structuredClone(event); Object.assign(poison.judgements[0].binding, { requestQuote: "PRIVATE" }); assert.equal(checkedEvidenceDiagnostic(poison), undefined);
  let reads = 0; const getter = structuredClone(r.diagnostics) as PreparedPassageBindingDiagnostic[]; Object.defineProperty(getter[0], "reasons", { enumerable: true, get() { reads++; throw Error("PRIVATE"); } });
  const out: unknown[] = []; recordScope(e => out.push(e), 1, candidate, verdict(), getter); assert.equal(reads, 0); assert.deepEqual(out, [{ stage: "invalid" }]);
});

void test("logging absent/enabled/throwing/mutating has identical provider bodies, calls and returned evidence", async () => {
  async function run(kind: string) {
    const bodies: string[] = [], logs: string[] = [], profile = createSearchProfile("3a3b3411-e460-4475-acab-c99fb844c69d", () => {}, () => 0, line => { logs.push(line); if (kind === "throw") throw Error("SINK"); });
    if (kind !== "absent") profile.enableEvidenceDiagnostics({ generation: "qwen-" + "a".repeat(24), preparation: "b".repeat(24) });
    let calls = 0; const result = await selectPreparedCriterionEvidence([candidate], preparedSourceContext([{ role: "user", content: qs[0] }], task.query), [task.query], signal(), { embed, profile,
      generate: async (system, messages, schema) => { bodies.push(JSON.stringify({ system, messages, schema })); return ++calls === 1 ? selection() : verdict(); }, trace: event => { if (kind === "mutate") { const raw = event.result as { sources: { actorId: string }[] }; raw.sources[0].actorId = "unbound"; } },
    }, task); return { bodies, calls, result, logs };
  }
  const baseline = await run("absent"); for (const kind of ["enabled", "throw", "mutate"]) { const actual = await run(kind); assert.deepEqual(actual.bodies, baseline.bodies); assert.equal(actual.calls, baseline.calls); assert.deepEqual(actual.result, baseline.result); }
  const lines: string[] = [], recorder = createEvidenceDiagnosticRecorder("3a3b3411-e460-4475-acab-c99fb844c69d", line => lines.push(line));
  for (let i = 0; i < 200; i++) recordScope(recorder, 1, candidate, verdict(), good().diagnostics); recorder.finish("completed");
  assert.ok(lines.reduce((n, line) => n + Buffer.byteLength(line), 0) <= evidenceDiagnosticLimits.bytes); assert.equal(lines.map(line => JSON.parse(line)).filter(row => row.stage === "overflow").length, 1);
});
