import test from "node:test";
import assert from "node:assert/strict";
import { modelCallBudget } from "../../src/lib/brain/model-call-budget";
import { executeCriteria, type CriterionEvidenceBinding } from "../../src/lib/brain/criteria-executor";
import { evidencePackets, answerRequirements, answerSchemaForEvidence, checkAnswerDocument } from "../../src/lib/brain/evidence-answer";
import { writeEvidenceAnswer } from "../../src/lib/brain/evidence-writer";
import { semanticCatalogueVersion } from "../../src/lib/brain/semantic-catalogue";
import { chatRequest } from "../../src/lib/brain/model-provider";
import type { Criterion } from "../../src/lib/brain/criteria-plan";
const criterion = (needIndex: number, need: string): Criterion => ({ needIndex, need, concept: "guidance.saved", operation: "explain", direction: "none", areas: [], year: "latest", detail: "", limit: 5, timeComparison: "same-period", rankBy: "value", query: need, finnishQuery: need });
const hit = (text: string) => ({ url: "https://www.kela.fi/fixture", title: "Synthetic public fixture", quote: text, passages: [text], scopeVerified: true as const, savedState: "snapshot" as const, retrievedAt: "2026-10-20T00:00:00Z", sourceUpdatedAt: null });
const bindings: CriterionEvidenceBinding[] = [
  { needIndex: 1, need: "Official identity document", status: "no-evidence", data: [], web: [] },
  { needIndex: 2, need: "Public healthcare access", status: "evidence", data: [], web: [0] },
];
const web = [hit("The card is not required to use public healthcare.")];
const passing = { valid: true, issues: [], reason: "Synthetic verdict, not answer-quality evidence", grounded: true, relevant: true, natural: true, coverageAccurate: true, rolesPreserved: true };
const draft = (text: string, needs = [2], ids = [1], coverage = "partial") => ({ coverage, blocks: [{ kind: "paragraph", headers: [], rows: [{ cells: [text], evidence: ids, needs }] }] });
const messages = [{ role: "user" as const, content: "Is the card an official identity document, and is it needed for public healthcare?" }];

void test("executor preserves exact criterion ownership through cache hits without merging same-URL passages", async () => {
  let reads = 0;
  const result = await executeCriteria({ version: semanticCatalogueVersion, goal: "Two distinct needs", criteria: [criterion(1, "Identity"), criterion(2, "Access"), criterion(3, "Identity")] }, "en", AbortSignal.timeout(5000), {
    read: async () => { throw Error("NO_DATA"); },
    corpus: async c => { reads++; return [hit(c.need === "Identity" ? "The card is not an official identity document." : web[0].quote)]; },
  });
  assert.equal(reads, 2);
  assert.equal(result.web.length, 2);
  assert.deepEqual(result.bindings.map(b => b.web), [[0], [1], [0]]);
  const packets = evidencePackets(result.data, result.web, result.bindings);
  assert.deepEqual(packets.map(p => p.needs), [[1, 3], [2]]);
  assert.notEqual(packets[0].text, packets[1].text);
});
void test("captured failure shape cannot cite healthcare evidence for an unverified identity claim even with all-true verifier", async () => {
  const falseAbsence = "Lähteissä ei kerrota, onko Kela-kortti virallinen henkilöllisyystodistus.";
  let writes = 0, checks = 0;
  const result = await writeEvidenceAnswer([], web, messages, "fi", AbortSignal.timeout(5000), true, async system => {
    if (system.startsWith("Validate")) { checks++; return passing; }
    writes++; return draft(falseAbsence, [1]);
  }, undefined, [], undefined, undefined, bindings);
  assert.equal(writes, 2, "retain the existing two-attempt cap");
  assert.equal(checks, 0, "server rejects the bad handoff before a permissive verifier");
  assert.ok(!result.markdown.includes(falseAbsence));
});
void test("per-need support, complete coverage and omitted supported needs are enforced before rendering", () => {
  const both = [hit("Not an official identity document."), web[0]];
  const all: CriterionEvidenceBinding[] = [{ ...bindings[0], status: "evidence", web: [0] }, { ...bindings[1], web: [1] }];
  const packets = evidencePackets([], both, all), report = answerRequirements(all, packets);
  assert.throws(() => checkAnswerDocument(draft("Identity fact", [1], [2]), packets, report), /ANSWER_REQUIREMENT_SUPPORT/);
  assert.throws(() => checkAnswerDocument(draft("Access fact", [2], [2]), packets, report), /ANSWER_REQUIREMENT_OMITTED/);
  const partialPackets = evidencePackets([], web, bindings), partialReport = answerRequirements(bindings, partialPackets);
  assert.throws(() => checkAnswerDocument(draft("Access fact", [2], [1], "complete"), partialPackets, partialReport), /ANSWER_COVERAGE_GAP/);
  assert.throws(() => checkAnswerDocument({ coverage: "partial", blocks: [{ kind: "paragraph", headers: [], rows: [{ cells: ["No binding"], evidence: [1] }] }] }, partialPackets, partialReport), /ANSWER_REQUIREMENT_SUPPORT/);
  assert.ok(JSON.stringify(answerSchemaForEvidence(partialPackets, partialReport)).includes('"needs"'));
});
void test("supported negative facts pass and verifier sees original need-to-packet ownership", async () => {
  const negative = "The card is not an official identity document.";
  const own: CriterionEvidenceBinding[] = [{ ...bindings[0], status: "evidence", web: [0] }];
  let calls = 0;
  const result = await writeEvidenceAnswer([], [hit(negative)], [messages[0]], "en", AbortSignal.timeout(5000), true, async (system, history) => {
    calls++;
    const payload = JSON.parse(history[0].content);
    assert.deepEqual(payload.requirements[0].evidenceIds, [1]);
    assert.deepEqual(payload.evidence[0].needs, [1]);
    if (system.startsWith("Validate")) { assert.deepEqual(payload.statements[0].needs, [1]); return passing; }
    return draft(negative, [1], [1], "complete");
  }, undefined, [], undefined, undefined, own);
  assert.equal(calls, 2);
  assert.ok(result.markdown.includes(negative));
  assert.equal(result.sources.length, 1);
});
void test("semantic verifier can reject a statement mislabeled as another supported need without losing ownership on retry", async () => {
  let checks = 0, writes = 0;
  const result = await writeEvidenceAnswer([], web, messages, "en", AbortSignal.timeout(5000), true, async (system, history) => {
    const payload = JSON.parse(history[0].content);
    assert.equal(payload.requirements[0].status, "no-evidence");
    if (system.startsWith("Validate")) {
      checks++;
      assert.deepEqual(payload.statements[0].needs, [2]);
      return checks === 1 ? { ...passing, valid: false, relevant: false, issues: ["Identity claim mislabeled as healthcare access"], reason: "Wrong need" } : passing;
    }
    writes++; return draft(writes === 1 ? "The source says nothing about official identity." : web[0].quote);
  }, undefined, [], undefined, undefined, bindings);
  assert.equal(writes, 2); assert.equal(checks, 2);
  assert.ok(!result.markdown.includes("says nothing"));
});
void test("policy exclusions never inherit ownership by URL or authorize a missing packet", () => {
  const packets = evidencePackets([], [{ ...web[0], savedState: "stale" }], bindings);
  assert.equal(packets.length, 0);
  assert.equal(answerRequirements(bindings, packets)[1].status, "no-evidence");
  assert.throws(() => evidencePackets([], web, [{ ...bindings[1], web: [7] }]), /ANSWER_HANDOFF_INVALID/);
  assert.throws(() => evidencePackets([], web, [{ ...bindings[1], needIndex: 1, status: "budget" }]), /ANSWER_HANDOFF_INVALID/);
});
void test("duplicate references to a cached numeric table retain all checked need owners and render once", () => {
  const table = { markdown: "Year 2025.\n| Place | Count |\n| --- | --- |\n| A | 43 |", tables: [{ headers: ["Place", "Count"], rows: [["A", "43"]] }], sources: [{ url: "https://statfin.stat.fi/fixture", period: "2025", version: "fixture" }] };
  const owners: CriterionEvidenceBinding[] = bindings.map(b => ({ ...b, status: "evidence", data: [0], web: [] }));
  const packets = evidencePackets([table], [], owners), report = answerRequirements(owners, packets);
  const raw = { coverage: "complete", blocks: [1, 2].map(need => ({ kind: "data-table", headers: [], rows: [{ cells: ["1"], evidence: [1], needs: [need] }] })) };
  const checked = checkAnswerDocument(raw, packets, report);
  assert.equal(checked.blocks.length, 1);
  assert.deepEqual(checked.blocks[0].rows[0].needs, [1, 2]);
  assert.deepEqual(checked.blocks[0].rows[0].cells, ["A", "43"]);
  raw.blocks[1].rows[0].needs = [3];
  assert.throws(() => checkAnswerDocument(raw, packets, report), /ANSWER_REQUIREMENT_SUPPORT/);
});
void test("multi-need writer and verifier requests fit the actual provider body and output limits", async () => {
  const table = { markdown: "Year 2025.\n| Place | Count |\n| --- | --- |\n| A | 43 |", tables: [{ headers: ["Place", "Count"], rows: [["A", "43"]] }], sources: [{ url: "https://statfin.stat.fi/fixture", period: "2025", version: "fixture" }] };
  const owners: CriterionEvidenceBinding[] = [{ ...bindings[0], status: "evidence", data: [0] }, bindings[1]];
  const sizes: number[] = [];
  const passage = "The card is not required to use public healthcare. ".repeat(72).trim();
  const result = await writeEvidenceAnswer([table], [hit(passage)], messages, "fi", AbortSignal.timeout(5000), true, async (system, history, schema, _signal, _admin, _tokens, _profile, purpose) => {
    assert.equal(purpose, sizes.length === 0 ? "evidence-write" : "evidence-verify");
    const request = chatRequest({ BRAIN_CHAT_PROVIDER: "openai", BRAIN_OPENAI_ENABLED: "true", OPENAI_API_KEY: "offline-placeholder" }, [{ role: "system", content: system }, ...history], schema, purpose);
    sizes.push(Buffer.byteLength(request.body));
    assert.ok(sizes.at(-1)! <= modelCallBudget("openai", purpose).maxRequestBytes);
    assert.equal(JSON.parse(request.body).max_completion_tokens, modelCallBudget("openai", purpose).maxCompletionTokens);
    if (system.startsWith("Validate")) return passing;
    return { coverage: "complete", blocks: [{ kind: "data-table", headers: [], rows: [{ cells: ["1"], evidence: [1], needs: [1] }] }, { kind: "paragraph", headers: [], rows: [{ cells: [web[0].quote], evidence: [2], needs: [2] }] }] };
  }, undefined, [], undefined, undefined, owners);
  assert.equal(sizes.length, 2);
  assert.ok(result.markdown.includes("43"));
});
