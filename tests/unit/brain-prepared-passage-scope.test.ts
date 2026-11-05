import test from "node:test";
import assert from "node:assert/strict";
import { checkedPreparedPassageBundle, preparedPassageScopeSchema, preparedPassageScopePrompt } from "../../src/lib/brain/prepared-passage-scope";
import { checkedPassageBundle } from "../../src/lib/brain/source-passage-scope";
import { checkedModelOutput } from "../../src/lib/brain/openai-schema";

// Public InfoFinland CC BY 4.0 passages, canonical production archive4450c74c...,
// Work in Finland sections6/7. The bounded full-section before/after probe is
// separately retained in artifacts/partial-answer-coverage-20261104.
const applicant = "Applying for a residence permit\nYou must apply for the first residence permit before you come to Finland.";
const employer = "Employer’s role in the permit process\nThe employer must notify the Finnish Immigration Service of the terms and conditions of employment.";
const candidate = { url: "https://infofinland.fi/moving-to-finland/non-eu-citizens/work-in-finland", title: "Work in Finland", passages: [applicant, employer], fingerprint: "unchanged-fixture" };
const questions = ["I am outside Finland and have a job offer. Explain my next steps and what my employer needs to do."];
const actor = (audience = "individual", requestQuote = "my next steps") => ({ audience, requestQuote });
const judgement = (id: number, actorId = id, evidenceAudience = id ? "employer" : "individual") => ({ id, actorId, evidenceKind: "substantive", applicability: "direct", evidenceScope: id ? "Employer submits terms of employment" : "Applicant submits first permit application abroad", evidenceAudience, conflict: "none", scopeMatches: true });
const response = () => ({ requestedActors: [actor(), actor("employer", "what my employer needs to do")], requestedTask: "procedure", sources: [judgement(0), judgement(1)] });
const checked = (raw: unknown, qs = questions, c = candidate) => checkedPreparedPassageBundle(raw, c, qs);

void test("three/four-character admitted questions have a satisfiable exact-quote contract", () => {
  for (const question of ["Tax", "Tax?"]) {
    const c = { ...candidate, passages: ["Tax instructions are available from the tax authority."] };
    const raw = { requestedActors: [actor("general", "Tax")], requestedTask: "fact", sources: [judgement(0, 0, "general")] };
    assert.deepEqual(checkedModelOutput(preparedPassageScopeSchema(1, [question]), raw), raw);
    assert.deepEqual(checked(raw, [question], c), c);
  }
});

void test("explicit applicant and employer tasks retain both same-page passages without relaxing legacy actor checks", () => {
  const raw = response();
  assert.deepEqual(checkedModelOutput(preparedPassageScopeSchema(2, questions), raw), raw);
  const after = checked(raw)!;
  assert.deepEqual(after, candidate); assert.notEqual(after, candidate);
  const { actorId: _a, ...first } = raw.sources[0], { actorId: _b, ...second } = raw.sources[1]; void _a; void _b;
  for (const requestedAudience of ["individual", "employer", "professional", "organisation", "authority", "general", "unknown"]) {
    const before = checkedPassageBundle({ requestedAudience, requestedScope: "Applicant and employer tasks", requestedTask: "procedure", sources: [first, second].map(s => ({ ...s, supportingPassage: 0 })) }, candidate);
    assert.ok((before?.passages.length ?? 0) < 2);
  }
});
void test("applicant-only scope cannot anchor a rewrite-only, source-only, assistant or omitted-old-topic employer task", () => {
  for (const qs of [["Explain my next steps as an applicant."], ["My new question is about my own application."]]) assert.throws(() => checked(response(), qs), /SOURCE_RANK_INVALID/);
  const raw = response(); raw.requestedActors[1].requestQuote = "The employer must notify";
  assert.throws(() => checked(raw), /SOURCE_RANK_INVALID/);
});
void test("an employer entry elsewhere in the actor table never authorizes the wrong actorId", () => {
  const raw = response(); raw.sources[1].actorId = 0;
  assert.deepEqual(checked(raw)!.passages, [applicant]);
});
void test("professional and authority workflows cannot be transferred to either requested actor", () => {
  for (const evidenceAudience of ["professional", "authority", "organisation"]) {
    const raw = response(); raw.sources[1].evidenceAudience = evidenceAudience;
    assert.deepEqual(checked(raw)!.passages, [applicant]);
  }
});
void test("negated, conflicting, navigation, background, unknown and unestablished judgements stay rejected", () => {
  const patches = [{ conflict: "action" }, { conflict: "audience" }, { scopeMatches: false }, { evidenceKind: "navigation" }, { evidenceKind: "background" }, { evidenceKind: "unknown" }, { applicability: "unestablished" }, { applicability: "conflicting" }, { applicability: "unknown" }];
  for (const patch of patches) { const raw = response(); Object.assign(raw.sources[1], patch); assert.deepEqual(checked(raw)!.passages, [applicant]); }
  assert.match(preparedPassageScopePrompt, /A negated task is not requested/);
  assert.match(preparedPassageScopePrompt, /Quoted old subjects do not override/);
});
void test("a changed newest actor cannot borrow an old task quote, and a negated task still requires rejection", () => {
  const latestOnly = ["Now explain only my next steps as the applicant."];
  assert.throws(() => checked(response(), latestOnly), /SOURCE_RANK_INVALID/);
  const negated = ["Explain my next steps, not what my employer needs to do."];
  const raw = response(); raw.sources[1].scopeMatches = false; raw.sources[1].conflict = "action";
  assert.deepEqual(checked(raw, negated)!.passages, [applicant]);
  // Exact anchoring proves provenance, not semantic entailment. The same scope
  // model must judge negation against full original context; no keyword or quote
  // match is substituted for the existing applicability/conflict judgement.
});
void test("conditional answers retain the existing conditions-only rule", () => {
  const raw = response(); raw.sources[1].applicability = "conditional-answer";
  assert.deepEqual(checked(raw)!.passages, [applicant]);
  raw.requestedTask = "conditions"; assert.deepEqual(checked(raw)!.passages, candidate.passages);
});
void test("general and unknown entries cannot launder a multi-actor union", () => {
  for (const audience of ["general", "unknown"]) { const raw = response(); raw.requestedActors[1].audience = audience; assert.throws(() => checked(raw), /SOURCE_RANK_INVALID/); }
  const raw = response(); raw.requestedActors[1].audience = "individual"; assert.throws(() => checked(raw), /SOURCE_RANK_INVALID/);
});
void test("genuinely general evidence keeps legacy compatibility only for the referenced actor", () => {
  const raw = response(); raw.sources[0].evidenceAudience = "general";
  assert.deepEqual(checked(raw)!.passages, candidate.passages);
  raw.sources[1].actorId = -1; raw.sources[1].evidenceAudience = "general";
  assert.deepEqual(checked(raw)!.passages, [applicant]);
});
void test("quotes require exact safe-original provenance and bounded distinct actor references", () => {
  for (const quote of ["my", "My next steps", "employer fills in the form", "x".repeat(101), " my next steps"]) {
    const raw = response(); raw.requestedActors[0].requestQuote = quote; assert.throws(() => checked(raw), /SOURCE_RANK_INVALID/);
  }
  for (const actorId of [-2, 2, 0.5, NaN]) { const raw = response(); raw.sources[1].actorId = actorId; assert.throws(() => checked(raw), /SOURCE_RANK_INVALID/); }
  const raw = response(); raw.requestedActors.push(actor("authority", "outside Finland")); assert.throws(() => checked(raw), /SOURCE_RANK_INVALID/);
});
void test("one judgement per original passage and source shape remain strict", () => {
  const missing = response(); missing.sources.pop(); assert.throws(() => checked(missing), /SOURCE_RANK_INVALID/);
  const duplicate = response(); duplicate.sources[1].id = 0; assert.throws(() => checked(duplicate), /SOURCE_RANK_INVALID/);
  const wrong = response(); Object.assign(wrong.sources[1], { supportingPassage: 1 }); assert.throws(() => checked(wrong), /SOURCE_RANK_INVALID/);
  const extra = response(); Object.assign(extra.sources[0], { arbitrary: "ignored?" }); assert.throws(() => checked(extra), /SOURCE_RANK_INVALID/);
  const inherited = Object.create(response()) as unknown; assert.throws(() => checked(inherited), /SOURCE_RANK_INVALID/);
});
void test("prepared fields reject coercible enums, booleans and passage numbers", () => {
  for (const patch of [{ supportingPassage: "0" }, { evidenceKind: { toString: () => "substantive" } }, { applicability: ["direct"] }, { evidenceAudience: new String("individual") }, { conflict: ["none"] }, { scopeMatches: 1 }]) {
    const raw = response(); Object.assign(raw.sources[0], patch); assert.throws(() => checked(raw), /SOURCE_RANK_INVALID/);
  }
  const raw = response(); Object.assign(raw, { requestedTask: { toString: () => "procedure" } }); assert.throws(() => checked(raw), /SOURCE_RANK_INVALID/);
});
void test("rejection does not mutate the source, and output retains passage order and identity", () => {
  const raw = response(); raw.sources.reverse(); const original = structuredClone(candidate);
  const result = checked(raw)!; assert.deepEqual(result, original); assert.deepEqual(candidate, original);
  assert.equal(result.fingerprint, candidate.fingerprint); assert.equal(result.url, candidate.url);
  raw.sources.forEach(s => { s.scopeMatches = false; s.actorId = -1; }); assert.equal(checked(raw), null);
});
void test("question/passages/schema bounds do not add a call or expand existing read budgets", () => {
  for (const qs of [[], [""], Array(5).fill("valid question"), ["x".repeat(2049)], ["ä".repeat(1025)]]) assert.throws(() => preparedPassageScopeSchema(2, qs), /SOURCE_RANK_INVALID/);
  assert.throws(() => preparedPassageScopeSchema(0, questions), /SOURCE_PASSAGE_BOUND/);
  assert.throws(() => preparedPassageScopeSchema(7, questions), /SOURCE_PASSAGE_BOUND/);
  assert.throws(() => checked(response(), questions, { ...candidate, passages: ["x".repeat(12001), employer] }), /SOURCE_PASSAGE_BOUND/);
  const schema = preparedPassageScopeSchema(6, questions); assert.equal(schema.properties.sources.minItems, 6); assert.equal(schema.properties.sources.maxItems, 6);
  assert.equal(schema.properties.requestedActors.maxItems, 2);
  assert.match(preparedPassageScopePrompt, /More than two actors cannot be fully represented/);
  assert.ok(preparedPassageScopePrompt.length <= 5000);
  assert.ok(!preparedPassageScopePrompt.includes("First extract requestedAudience (the actor whose task the user asks about)."));
});
