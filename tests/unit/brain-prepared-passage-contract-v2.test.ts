import test from "node:test";
import assert from "node:assert/strict";
import { preparedPassageDecision, checkedPreparedPassageBundle, preparedPassageScopeSchema, PreparedPassageContractError } from "../../src/lib/brain/prepared-passage-scope";
import { sourceRankSchema } from "../../src/lib/brain/source-ranking";
import { checkedModelOutput } from "../../src/lib/brain/openai-schema";

const questions = ["Explain my application and the employer contribution, including another way to confirm my access."];
const candidate = { url: "https://www.kela.fi/kela-kortti", title: "Public fixture", passages: ["An applicant may apply online.", "An employer supplies its own information.", "An individual may confirm access with identification."] };
const judgement = (id: number, actorId = 0, evidenceAudience = "individual") => ({ id, actorId, evidenceAudience, evidenceScope: "Requested public procedure", evidenceKind: "substantive", applicability: "direct", conflict: "none", scopeMatches: true });
const verdict = () => ({ requestedActors: [{ audience: "individual", requestQuote: "my application" }, { audience: "employer", requestQuote: "employer contribution" }], requestedTask: "procedure", sources: [judgement(0), judgement(1, 1, "employer"), judgement(2)] });
const decide = (raw: unknown) => preparedPassageDecision(raw, candidate, questions);

void test("new prepared wire schema removes only the duplicate pointer, general ranker retains it", () => {
  const schema = preparedPassageScopeSchema(3, questions);
  assert.equal(Object.hasOwn(schema.properties.sources.items.properties, "supportingPassage"), false);
  assert.equal(schema.properties.sources.items.required.includes("supportingPassage"), false);
  assert.equal(sourceRankSchema.properties.sources.items.required.includes("supportingPassage"), true);
  assert.deepEqual(checkedModelOutput(schema, verdict()), verdict());
});
void test("old and mixed -1 or0 pointer verdicts are invalid, never normalized into acceptance", () => {
  for (const pointer of [-1, 0]) for (const all of [false, true]) {
    const raw = verdict(); (all ? raw.sources : raw.sources.slice(0, 1)).forEach(s => Object.assign(s, { supportingPassage: pointer }));
    assert.deepEqual(decide(raw), { kind: "invalid-contract", reason: "closed-contract" });
    assert.throws(() => checkedPreparedPassageBundle(raw, candidate, questions), PreparedPassageContractError);
    assert.throws(() => checkedModelOutput(preparedPassageScopeSchema(3, questions), raw));
  }
});
void test("an allowed later passage survives independently with original identity and no pointer", () => {
  const raw = verdict(); raw.sources[0].scopeMatches = false; raw.sources[1].scopeMatches = false;
  const out = decide(raw); assert.equal(out.kind, "accepted");
  if (out.kind !== "accepted") return;
  assert.deepEqual(out.candidate.passages, [candidate.passages[2]]);
  assert.deepEqual(out.dispositions[2], { id: 2, kind: "accepted" });
  assert.equal(out.candidate.url, candidate.url);
});
void test("actor separation is retained and no missing actor is defaulted to zero", () => {
  const raw = verdict(); raw.sources[1].actorId = 0; raw.sources[2].actorId = -1;
  const out = decide(raw); assert.equal(out.kind, "accepted"); if (out.kind !== "accepted") return;
  assert.deepEqual(out.candidate.passages, [candidate.passages[0]]);
  assert.deepEqual(out.dispositions[1], { id: 1, kind: "rejected", reasons: ["audience-incompatible"] });
  assert.deepEqual(out.dispositions[2], { id: 2, kind: "rejected", reasons: ["actor-unbound"] });
});
void test("unknown requested actor plus general evidence cannot establish an accepted match", () => {
  const raw = { requestedActors: [{ audience: "unknown", requestQuote: "my application" }], requestedTask: "fact", sources: candidate.passages.map((_, i) => judgement(i, 0, "general")) };
  const out = decide(raw); assert.equal(out.kind, "rejected");
  if (out.kind !== "rejected") return;
  assert.ok(out.dispositions.every(d => d.kind === "rejected" && d.reasons.includes("actor-unknown")));
});
void test("legitimate applicability, navigation, conflict and role exclusions remain rejections", () => {
  for (const patch of [{ evidenceKind: "navigation" }, { evidenceKind: "background" }, { conflict: "action" }, { applicability: "unknown" }, { applicability: "unestablished" }, { applicability: "conditional-answer" }, { evidenceAudience: "professional" }]) {
    const raw = verdict(); raw.sources.forEach(s => Object.assign(s, patch));
    assert.equal(decide(raw).kind, "rejected");
  }
  const conditions = verdict(); conditions.requestedTask = "conditions"; conditions.sources.forEach(s => s.applicability = "conditional-answer");
  assert.equal(decide(conditions).kind, "accepted");
});
void test("complete verdict validation precedes disposition, including later malformed rows", () => {
  const raw = verdict(); raw.sources[0].actorId = -1;
  Object.assign(raw.sources[2], { supportingPassage: -1, privateValue: "PRIVATE_SENTINEL" });
  const out = decide(raw); assert.deepEqual(out, { kind: "invalid-contract", reason: "closed-contract" });
  assert.equal(JSON.stringify(out).includes("PRIVATE_SENTINEL"), false);
});
void test("accessors, duplicate IDs, unsafe actors and coercible fields fail closed without reading getters", () => {
  let reads = 0; const raw = verdict();
  Object.defineProperty(raw.sources[2], "actorId", { enumerable: true, get() { reads++; throw Error("PRIVATE_SENTINEL"); } });
  assert.equal(decide(raw).kind, "invalid-contract"); assert.equal(reads, 0);
  const indexed = verdict(); Object.defineProperty(indexed.sources, "2", { enumerable: true, get() { reads++; throw Error("PRIVATE_SENTINEL"); } });
  assert.equal(decide(indexed).kind, "invalid-contract"); assert.equal(reads, 0);
  const duplicate = verdict(); duplicate.sources[2].id = 0; assert.equal(decide(duplicate).kind, "invalid-contract");
  const quote = verdict(); quote.requestedActors[0].requestQuote = "not in the original"; assert.equal(decide(quote).kind, "invalid-contract");
  const coerced = verdict(); Object.assign(coerced.sources[2], { actorId: "0" }); assert.equal(decide(coerced).kind, "invalid-contract");
});
void test("decisions are detached frozen primitives and inputs remain unchanged", () => {
  const raw = verdict(), before = structuredClone(raw); raw.sources[0].scopeMatches = false;
  before.sources[0].scopeMatches = false; const out = decide(raw);
  assert.deepEqual(raw, before);
  if (out.kind === "invalid-contract") return;
  assert.equal(Object.isFrozen(out), true); assert.equal(Object.isFrozen(out.dispositions), true);
  assert.equal(Object.isFrozen(out.dispositions[0]), true);
  const d = out.dispositions[0]; if (d.kind === "rejected") assert.equal(Object.isFrozen(d.reasons), true);
});
