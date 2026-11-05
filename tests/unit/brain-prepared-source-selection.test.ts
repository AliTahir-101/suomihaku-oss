import test from "node:test";
import assert from "node:assert/strict";
import { selectPreparedEvidence } from "../../src/lib/brain/prepared-source-selection";
import { preparedSourceContext } from "../../src/lib/brain/prepared-source-context";
import { preparedQueries } from "../../src/lib/brain/prepared-session";
import { publicSourceContext } from "../../src/lib/brain/web-plan";
import { checkedModelOutput } from "../../src/lib/brain/openai-schema";
import { chatRequest } from "../../src/lib/brain/model-provider";
import { writeEvidenceAnswer } from "../../src/lib/brain/evidence-writer";
import type { GenerationCandidate } from "../../src/lib/brain/generation-reader";
import type { PreparedProviders } from "../../src/lib/brain/prepared-session";

const question = "I am not an EU or EEA citizen. I am outside Finland and have a job offer. How do I apply for my first residence permit for an employed person (TTOL)? Please explain my next steps and what my employer needs to do.";
const messages = [{ role: "user" as const, content: question }];
const criterion = { need: "First employed person permit application steps outside Finland", query: "First employed person permit application and employer duties Finland", finnishQuery: "Ensimmäinen työntekijän oleskelulupa ja työnantajan tehtävät" };
// Deliberately synthetic passages and semantic verdicts. These test plumbing,
// checked scope and rendering, not live model or legal-answer quality.
const candidate: GenerationCandidate = {
  url: "https://migri.fi/en/fixture", title: "Offline application fixture", pageContext: "First application from abroad",
  passages: ["Applicant steps\nSubmit your application and prove your identity.", "Employer steps\nThe employer supplies the terms of employment."],
  sourceId: "offline-fixture", kind: "webChunks", language: "en", fingerprint: "offline-fixture", retrievedAt: "2026-10-26T13:28:19.934Z",
};
const judgement = (id: number) => ({ id, actorId: id, evidenceKind: "substantive", applicability: "direct", evidenceScope: id ? "Employer supplies terms of employment" : "Applicant submits application and proves identity", evidenceAudience: id ? "employer" : "individual", conflict: "none", scopeMatches: true });
const verdict = () => ({ requestedActors: [{ audience: "individual", requestQuote: "my next steps" }, { audience: "employer", requestQuote: "what my employer needs to do" }], requestedTask: "procedure", sources: [judgement(0), judgement(1)] });
const signal = () => AbortSignal.timeout(5000);
const embed: PreparedProviders["embed"] = async () => { throw Error("OFFLINE_EMBEDDING_FORBIDDEN"); };

void test("actual long question reaches page and passage selection while outgoing queries remain identical", async () => {
  const context = preparedSourceContext(messages, criterion.need), before = publicSourceContext(messages, criterion.need);
  const queries = preparedQueries(criterion, context.retrieval.originalQuery, context.retrieval.scopeQuestions.length > 1);
  assert.deepEqual(queries, preparedQueries(criterion, before.originalQuery, before.scopeQuestions.length > 1));
  assert.ok(queries.every(q => q.length <= 160));
  let calls = 0;
  const evidence = await selectPreparedEvidence([candidate], context, queries, signal(), { embed, generate: async (_system, history, schema) => {
    const input = JSON.parse(history[0].content); calls++;
    if (calls === 1) { assert.equal(input.question, question); assert.deepEqual(input.previousAndCurrentQuestions, [question]); return checkedModelOutput(schema, { ids: [0] }); }
    assert.equal(input.originalQuestion, question);
    assert.deepEqual(input.candidates.map((p: { passages: { text: string }[] }) => p.passages[0].text), candidate.passages);
    return checkedModelOutput(schema, verdict());
  } });
  assert.equal(calls, 2); assert.deepEqual(evidence[0].passages, candidate.passages);
  assert.equal(evidence[0].quote, candidate.passages[0]); assert.equal(evidence[0].scopeVerified, true);
  assert.equal(evidence[0].savedState, "snapshot"); assert.equal(evidence[0].sourceUpdatedAt, null);
});

void test("both checked roles reach the unchanged writer and verifier without extra attempts", async () => {
  let selectionCalls = 0, writerCalls = 0;
  const evidence = await selectPreparedEvidence([candidate], preparedSourceContext(messages, criterion.need), [criterion.query], signal(), { embed, generate: async (_s, _m, schema) => checkedModelOutput(schema, ++selectionCalls === 1 ? { ids: [0] } : verdict()) });
  const result = await writeEvidenceAnswer([], evidence, messages, "en", signal(), true, async (system, history, schema) => {
    writerCalls++; const input = JSON.parse(history[0].content);
    assert.equal(input.evidence[0].text, candidate.passages.join("\n\n"));
    const raw = system.startsWith("Validate")
      ? { valid: true, issues: [], reason: "Synthetic contract verdict", grounded: true, relevant: true, natural: true, coverageAccurate: true, rolesPreserved: true }
      : { coverage: "complete", blocks: [{ kind: "steps", headers: [], rows: [
        { cells: ["Submit your application and prove your identity."], evidence: [1] },
        { cells: ["Your employer supplies the terms of employment."], evidence: [1] },
      ] }] };
    return checkedModelOutput(schema, Object.hasOwn(schema, "anyOf") ? { result: raw } : raw, "openai");
  });
  assert.equal(selectionCalls, 2); assert.equal(writerCalls, 2);
  assert.match(result.markdown, /Your employer supplies/); assert.equal(result.sources[0].url, candidate.url);
});

void test("a privacy-filtered fallback keeps the legacy actor check and cannot authorize an actor table", async () => {
  const context = preparedSourceContext([{ role: "user", content: "My account is private@example.fi" }], criterion.need);
  assert.equal(context.scopeStatus, "unavailable"); let calls = 0;
  const evidence = await selectPreparedEvidence([candidate], context, [criterion.query], signal(), { embed, generate: async (_s, history, schema) => {
    assert.ok(!history[0].content.includes("private@example.fi")); calls++;
    if (calls === 1) return { ids: [0] };
    assert.ok(!Object.hasOwn((schema as { properties: object }).properties, "requestedActors"));
    return { requestedAudience: "individual", requestedScope: "First application", requestedTask: "procedure", sources: verdict().sources.map(({ actorId: _id, ...row }) => { void _id; return { ...row, supportingPassage: 0 }; }) };
  } });
  assert.deepEqual(evidence[0].passages, [candidate.passages[0]]);
});

void test("empty selection and unknown requested permits cannot manufacture source evidence", async () => {
  let calls = 0;
  const context = preparedSourceContext([{ role: "user", content: "How do I apply for the nonexistent Aurora Express residence permit?" }], "Aurora Express residence permit");
  assert.deepEqual(await selectPreparedEvidence([candidate], context, ["Aurora Express residence permit"], signal(), { embed, generate: async () => { calls++; return { ids: [] }; } }), []);
  assert.equal(calls, 1);
  assert.deepEqual(await selectPreparedEvidence([], context, [], signal(), { embed, generate: async () => { throw Error("UNEXPECTED_MODEL"); } }), []);
});

void test("maximal passage payload retains the provider byte and output-token caps", async () => {
  const long = { ...candidate, title: "t".repeat(160), pageContext: "p".repeat(1000), passages: Array.from({ length: 6 }, () => "x".repeat(2000)) };
  const context = preparedSourceContext([{ role: "user", content: "q".repeat(950) }], criterion.need);
  let calls = 0;
  await assert.rejects(selectPreparedEvidence([long], context, ["q".repeat(160)], signal(), { embed, generate: async (system, history, schema) => {
    calls++;
    const request = chatRequest({ BRAIN_CHAT_PROVIDER: "openai", BRAIN_OPENAI_ENABLED: "true", OPENAI_API_KEY: "offline-placeholder" }, [{ role: "system", content: system }, ...history], schema);
    assert.ok(Buffer.byteLength(request.body) <= 24000);
    assert.equal(JSON.parse(request.body).max_completion_tokens, 512);
    if (calls === 1) return { ids: [0] };
    throw Error("OFFLINE_STOP_BEFORE_DISPATCH");
  } }), /OFFLINE_STOP_BEFORE_DISPATCH/);
  assert.equal(calls, 2);
});
