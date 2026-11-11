import assert from "node:assert/strict";
import test from "node:test";
import captured from "../fixtures/brain-guidance-claim-ref-swap-live.json";
import summary from "../fixtures/brain-stored-spouse-summary.json";
import procedure from "../fixtures/brain-stored-spouse-procedure.json";
import { preparedCriterionTask } from "../../src/lib/brain/prepared-criterion-task";
import { preparedSourceContext } from "../../src/lib/brain/prepared-source-context";
import { selectPreparedCriterionEvidence } from "../../src/lib/brain/prepared-source-selection";
import { executeCriteria } from "../../src/lib/brain/criteria-executor";
import { semanticCatalogueVersion } from "../../src/lib/brain/semantic-catalogue";
import { evidencePackets, answerRequirements, narrationEvidence, rowEvidenceSupport, checkAnswerDocument, type AnswerEvidence } from "../../src/lib/brain/evidence-answer";
import { writeEvidenceAnswer } from "../../src/lib/brain/evidence-writer";
import { checkedModelOutput, serializedChatBody } from "../../src/lib/brain/model-provider";
import type { GenerationCandidate } from "../../src/lib/brain/generation-reader";
import { modelCallBudget } from "../../src/lib/brain/model-call-budget";
const task = preparedCriterionTask({ needIndex: 1, query: "Spouse application and sponsor actions", finnishQuery: "Puolison hakemus ja perheenkokoaja" });
const messages = [{ role: "user" as const, content: captured.question }];
const signal = () => AbortSignal.timeout(10000);
async function replaySelection() {
  const candidates: GenerationCandidate[] = [summary, procedure].map((f, i) => ({ url: f.url, title: "title" in f ? f.title : "Public application procedure", pageContext: "Applicant and sponsor duties", passages: f.passages.map(p => p.text), sourceId: f.url, kind: i === 0 ? "ptvChunks" : "webChunks", language: "en", fingerprint: "saved-test-fixture", retrievedAt: f.retrievedAt }));
  let ordinal = 0;
  const web = await selectPreparedCriterionEvidence(candidates, preparedSourceContext(messages, task.query), [task.query], signal(), { embed: async () => { throw Error("NO_EMBEDDING"); }, generate: async (_system, _history, schema) => {
    assert.ok(ordinal < 2);
    return checkedModelOutput(schema, ordinal++ === 0 ? captured.selection : captured.scope, "openai");
  } }, task);
  assert.equal(ordinal, 2);
  const execution = await executeCriteria({ version: semanticCatalogueVersion, goal: "Spouse process", criteria: [{ needIndex: 1, need: task.query, concept: "guidance.saved", operation: "explain", direction: "none", areas: [], year: "latest", detail: "", limit: 5, timeComparison: "same-period", rankBy: "value", query: task.query, finnishQuery: task.finnishQuery }] }, "en", signal(), { read: async () => { throw Error("NO_DATA"); }, corpus: async () => web, corpusContract: () => "prepared-guidance-v1" });
  const packets = evidencePackets([], execution.web, execution.bindings);
  return { execution, packets, requirements: answerRequirements(execution.bindings, packets) };
}
void test("exact live swapped refs remain invalid while labels bind attachments and fees to their real claims", async () => {
  const { packets, requirements } = await replaySelection(), before = structuredClone(packets);
  for (const draft of captured.drafts) assert.throws(() => checkAnswerDocument(draft, packets, requirements), /ANSWER_NUMBER/);
  const projected = narrationEvidence(packets)[0];
  assert.ok(projected.text.includes("[Claim refs: 1:0]\n" + procedure.passages[2].text));
  assert.ok(projected.text.includes("[Claim refs: 1:1]\n" + procedure.passages[5].text));
  assert.deepEqual(projected.guidance!.claims.map(c => c.claimRef), ["1:0", "1:1"]);
  assert.ok(projected.guidance!.claims.every(c => !Object.hasOwn(c, "start") && !Object.hasOwn(c, "end")));
  assert.deepEqual(packets, before);
});
void test("labels use actual claim indexes across reordered/non-index-correlated and same-range claims without repeating source text", async () => {
  const { packets } = await replaySelection(), original = packets[0], [a, b] = original.guidance!.claims;
  const reordered: AnswerEvidence = { ...original, id: 7, guidance: { ...original.guidance!, claims: [{ ...b, passage: 99 }, { ...a, passage: 42 }, { ...b, passage: 3 }] } };
  const before = structuredClone(reordered), projected = narrationEvidence([reordered])[0];
  assert.ok(projected.text.includes("[Claim refs: 7:1]\n" + procedure.passages[2].text));
  assert.ok(projected.text.includes("[Claim refs: 7:0, 7:2]\n" + procedure.passages[5].text));
  assert.equal(projected.text.split(procedure.passages[5].text).length - 1, 1);
  assert.deepEqual(projected.guidance!.claims.map(c => c.claimRef), ["7:0", "7:1", "7:2"]);
  assert.deepEqual(reordered, before);
  for (const edit of [{ ...b, start: a.start + 1 }, { ...b, end: original.text.length + 1 }, { ...b, start: 0.5 }])
    assert.throws(() => narrationEvidence([{ ...original, guidance: { ...original.guidance!, claims: [a, edit] } }]), /ANSWER_HANDOFF_INVALID/);
});
void test("actual writer request carries aligned labels within its purpose budget; exact old drafts still fall back before verifier", async () => {
  const { execution, packets } = await replaySelection(); let writes = 0;
  await writeEvidenceAnswer([], execution.web, messages, "en", signal(), true, async (system, history, schema, _signal, _admin, _localTokens, _profile, purpose) => {
    assert.equal(system.startsWith("Validate"), false);
    assert.equal(purpose, "evidence-write");
    assert.match(system, /Do not infer references from passage numbers/);
    const input = JSON.parse(history[0].content), text = input.evidence[0].text;
    assert.ok(text.includes("[Claim refs: 1:0]\n" + procedure.passages[2].text));
    assert.ok(text.includes("[Claim refs: 1:1]\n" + procedure.passages[5].text));
    assert.ok(input.evidence[0].guidance.claims.every((c: object) => !Object.hasOwn(c, "start") && !Object.hasOwn(c, "end")));
    for (const provider of ["openai", "cloudflare", "ollama"] as const) {
      const budget = modelCallBudget(provider, purpose), body = serializedChatBody({ APP_ENV: "local", BRAIN_CHAT_PROVIDER: provider, BRAIN_OPENAI_ENABLED: "true" }, [{ role: "system", content: system }, ...history], schema, purpose);
      assert.ok(Buffer.byteLength(body) <= budget.maxRequestBytes);
      const json = JSON.parse(body); assert.equal(provider === "ollama" ? json.options.num_predict : json.max_completion_tokens, budget.maxCompletionTokens);
    }
    assert.ok(writes < 2);return checkedModelOutput(schema, captured.drafts[writes++], "openai");
  }, undefined, execution.outcomes, undefined, undefined, execution.bindings);
  assert.equal(writes, 2);
  assert.equal(packets[0].text, procedure.passages[2].text + "\n\n" + procedure.passages[5].text);
});
void test("verifier and row support retain exact original full passages and offsets without writer labels", async () => {
  const { execution, packets } = await replaySelection();let verified = false;
  const row = { cells: ["The source lists an electronic application fee of 750 euros."], evidence: [1], needs: [1], claimMode: "public" as const, claimRefs: ["1:1"] };
  assert.equal(rowEvidenceSupport(row, packets)[0].text, procedure.passages[5].text);
  await writeEvidenceAnswer([], execution.web, messages, "en", signal(), true, async (system, history, schema, _signal, _admin, _localTokens, _profile, purpose) => {
    assert.equal(purpose, system.startsWith("Validate") ? "evidence-verify" : "evidence-write");
    if (system.startsWith("Validate")) {
      verified = true; const input = JSON.parse(history[0].content), support = input.statements[0].support[0];
      assert.equal(support.text, procedure.passages[5].text);
      assert.equal(support.guidance.claims[0].start, 0);
      assert.equal(support.guidance.claims[0].end, procedure.passages[5].text.length);
      assert.equal(support.guidance.claims[0].claimRef, "1:1");
      assert.equal(support.text.includes("[Claim refs:"), false);
      return checkedModelOutput(schema, { result: { valid: true, issues: [], reason: "Offline ownership regression only", grounded: true, relevant: true, natural: true, coverageAccurate: true, rolesPreserved: true, conditionsPreserved: true } }, "openai");
    }
    return checkedModelOutput(schema, { coverage: "partial", blocks: [{ kind: "paragraph", headers: [], rows: [row] }] }, "openai");
  }, undefined, execution.outcomes, undefined, undefined, execution.bindings);
  assert.equal(verified, true);
});
