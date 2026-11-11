import test from "node:test";
import assert from "node:assert/strict";
import captured from "../fixtures/brain-verifier-support-overflow-live.json";
import { shareStatementSupportText, restoreStatementSupportText, statementSupportReferencePolicy } from "../../src/lib/brain/statement-support-packing";
import { evidenceModelRequest, EvidenceRequestLimit } from "../../src/lib/brain/evidence-request-packing";
import { serializedChatBody } from "../../src/lib/brain/model-provider";
import { productionLlmDevelopmentEnv } from "../../src/lib/brain/production-llm-profile";
import selectionCapture from "../fixtures/brain-guidance-claim-ref-swap-live.json";
import summary from "../fixtures/brain-stored-spouse-summary.json";
import procedure from "../fixtures/brain-stored-spouse-procedure.json";
import { preparedCriterionTask } from "../../src/lib/brain/prepared-criterion-task";
import { preparedSourceContext } from "../../src/lib/brain/prepared-source-context";
import { selectPreparedCriterionEvidence } from "../../src/lib/brain/prepared-source-selection";
import { executeCriteria } from "../../src/lib/brain/criteria-executor";
import { semanticCatalogueVersion } from "../../src/lib/brain/semantic-catalogue";
import { writeEvidenceAnswer } from "../../src/lib/brain/evidence-writer";
import { checkedModelOutput } from "../../src/lib/brain/model-provider";
import type { GenerationCandidate } from "../../src/lib/brain/generation-reader";

const env = productionLlmDevelopmentEnv({});
const legacyEnv = { BRAIN_CHAT_PROVIDER: "cloudflare" };
const statement = (text: string, owner: number) => ({ kind: "paragraph", cells: ["Candidate"], evidence: [owner], needs: [owner], claimMode: "public", claimRefs: [`${owner}:0`], support: [{ id: owner, kind: "official", text, sources: [{ url: `https://example.org/${owner}` }], needs: [owner], guidance: { taskId: `c${owner}`, actors: [{ ordinal: owner, role: owner === 1 ? "applicant" : "sponsor" }], claims: [{ claimRef: `${owner}:0`, actor: owner, recipient: 3 - owner, mode: owner === 1 ? "public" : "case", start: 0, end: text.length, conditionSource: "full-passage" }] } }] });

void test("historical overflow packs under legacy bounds; larger OpenAI verifier budget retains original input", () => {
  assert.equal(captured.provenance.originalSerializedBytes, 25033);
  assert.throws(() => serializedChatBody(legacyEnv, [{ role: "system", content: captured.system }, { role: "user", content: JSON.stringify(captured.input) }], captured.schema, "evidence-verify"), /CONTEXT_LIMIT/);
  const before = structuredClone(captured.input), request = evidenceModelRequest(legacyEnv, captured.system, captured.input, captured.schema, [], "evidence-verify"), packed = JSON.parse(request.messages[0].content);
  assert.equal(request.system, captured.system + statementSupportReferencePolicy);
  assert.deepEqual({ ...packed, statements: restoreStatementSupportText(packed.statements) }, captured.input);
  assert.deepEqual(captured.input, before);
  for (const providerEnv of [env, { BRAIN_CHAT_PROVIDER: "cloudflare" }, { BRAIN_CHAT_PROVIDER: "ollama", APP_ENV: "local" }]) {
    const body = serializedChatBody(providerEnv, [{ role: "system", content: request.system }, ...request.messages], captured.schema, "evidence-verify");
    assert.ok(Buffer.byteLength(body) <= 24000);
    const parsed = JSON.parse(body); assert.equal(providerEnv.BRAIN_CHAT_PROVIDER === "ollama" ? parsed.options.num_predict : parsed.max_completion_tokens, providerEnv.BRAIN_CHAT_PROVIDER === "openai" ? 1536 : 512);
  }
  assert.equal(packed.statements.filter((row: { support: object[] }) => row.support.some(support => Object.hasOwn(support, "sameTextAsSupport"))).length, 3);
  const larger = evidenceModelRequest(env, captured.system, captured.input, captured.schema, [], "evidence-verify");
  assert.equal(larger.system, captured.system); assert.equal(larger.messages[0].content, JSON.stringify(captured.input));
  const body = serializedChatBody(env, [{ role: "system", content: larger.system }, ...larger.messages], captured.schema, "evidence-verify");
  assert.ok(Buffer.byteLength(body) <= 65536);
});

void test("exact repeated text shares no claim, role, actor, source, need, condition or range metadata", () => {
  const rows = [statement("Same condition. 😀", 1), statement("Same condition. 😀", 2), statement("Same condition. 😀 ", 1)], before = structuredClone(rows), packed = shareStatementSupportText(rows);
  assert.deepEqual(packed[1].support[0].sameTextAsSupport, [0, 0]);
  assert.equal(packed[2].support[0].text, rows[2].support[0].text);
  assert.equal(packed[1].support[0].guidance, rows[1].support[0].guidance);
  assert.deepEqual(restoreStatementSupportText(packed), rows);
  assert.deepEqual(rows, before);
  const sameRow = [{ ...rows[0], support: [rows[0].support[0], rows[1].support[0]] }];
  assert.deepEqual(restoreStatementSupportText(shareStatementSupportText(sameRow)), sameRow);
});

void test("malformed, forward, missing, chained and mixed references fail closed", () => {
  const explicit = { id: 1, text: "A" }, ref = (to: unknown) => ({ id: 2, sameTextAsSupport: to });
  const rows = (supports: unknown[]) => supports.map(support => ({ support: [support] }));
  for (const input of [
    rows([ref([0, 0])]), rows([ref([1, 0]), explicit]), rows([explicit, ref([0, 1])]),
    rows([explicit, ref([0, 0]), ref([1, 0])]), rows([{ ...explicit, ...ref([0, 0]) }]),
    ...[null, "0:0", [-1, 0], [0.5, 0], [0], [0, 0, 0], [0, NaN]].map(bad => rows([explicit, ref(bad)])),
    rows([{ id: 1 }]), rows([{ id: 1, text: "A", unexpected: true }]),
  ]) assert.throws(() => restoreStatementSupportText(input), /EVIDENCE_PACKING_INVALID/);
  assert.throws(() => shareStatementSupportText(rows([explicit, ref([0, 0])])), /EVIDENCE_PACKING_INVALID/);
});

void test("unknown inputs, getters, sparse arrays, cycles and excessive data are bounded and rejected", () => {
  let reads = 0;
  const getter = { id: 1, get text() { reads++; return "A"; } };
  const cyclic: Record<string, unknown> = {}; cyclic.self = cyclic;
  const bad = [null, {}, new Array(2), Array.from({ length: 49 }, () => statement("A", 1)), [{ support: new Array(1) }], [{ support: [getter] }], [{ support: [{ id: 1, text: "A", guidance: { get actors() { reads++; return []; } } }] }], [{ support: [{ id: 1, text: "A", guidance: cyclic }] }], [{ support: [{ id: 1, text: "A".repeat(24001) }] }], [{ support: [{ id: 1, text: "A", guidance: { toJSON() { reads++; return {}; } } }] }]];
  for (const input of bad) assert.throws(() => shareStatementSupportText(input), /EVIDENCE_PACKING_INVALID/);
  assert.equal(reads, 0);
});

void test("packing covers all 48 server-expanded answer rows without changing their individual owners", () => {
  const rows = Array.from({ length: 48 }, (_, i) => ({ ...statement("Exact shared table support.", i % 2 + 1), cells: [`Expanded row ${i}`] }));
  const packed = shareStatementSupportText(rows);
  assert.deepEqual(restoreStatementSupportText(packed), rows);
  assert.deepEqual(packed[47].support[0].sameTextAsSupport, [0, 0]);
  assert.equal(packed[47].support[0].guidance, rows[47].support[0].guidance);
  assert.throws(() => shareStatementSupportText([...rows, rows[0]]), /EVIDENCE_PACKING_INVALID/);
});

void test("fitting requests stay unchanged and lossless sharing never bypasses the original ceiling", () => {
  const schema = { type: "object", additionalProperties: false, required: ["ok"], properties: { ok: { type: "boolean" } } };
  const input = { evidence: [{ id: 1, text: "" }], statements: [statement("Repeated.", 1), statement("Repeated.", 2)] };
  const request = evidenceModelRequest(legacyEnv, "Original policy", input, schema);
  assert.equal(request.system, "Original policy"); assert.equal(request.messages[0].content, JSON.stringify(input));
  assert.throws(() => evidenceModelRequest(legacyEnv, "x".repeat(24000), input, schema), EvidenceRequestLimit);
  const distinct = { ...input, statements: [statement("A".repeat(18000), 1), statement("B".repeat(18000), 2)] };
  assert.throws(() => evidenceModelRequest(legacyEnv, "Policy", distinct, schema), EvidenceRequestLimit);
});

void test("actual writer still exposes the unchanged role error and obeys independent rejecting verdicts", async () => {
  const messages = [{ role: "user" as const, content: selectionCapture.question }], task = preparedCriterionTask({ needIndex: 1, query: "Spouse application and sponsor actions", finnishQuery: "Puolison hakemus ja perheenkokoaja" }), signal = AbortSignal.timeout(10000);
  const candidates: GenerationCandidate[] = [summary, procedure].map((f, i) => ({ url: f.url, title: "title" in f ? f.title : "Public application procedure", pageContext: "Applicant and sponsor duties", passages: f.passages.map(p => p.text), sourceId: f.url, kind: i === 0 ? "ptvChunks" : "webChunks", language: "en", fingerprint: "offline-fixture", retrievedAt: f.retrievedAt }));
  let replayed = 0;
  const web = await selectPreparedCriterionEvidence(candidates, preparedSourceContext(messages, task.query), [task.query], signal, { embed: async () => { throw Error("NO_EMBEDDING"); }, generate: async (_system, _messages, schema) => checkedModelOutput(schema, replayed++ === 0 ? selectionCapture.selection : selectionCapture.scope, "openai") }, task);
  assert.equal(replayed, 2);
  const execution = await executeCriteria({ version: semanticCatalogueVersion, goal: "Spouse process", criteria: [{ needIndex: 1, need: task.query, concept: "guidance.saved", operation: "explain", direction: "none", areas: [], year: "latest", detail: "", limit: 5, timeComparison: "same-period", rankBy: "value", query: task.query, finnishQuery: task.finnishQuery }] }, "en", signal, { read: async () => { throw Error("NO_DATA_READ"); }, corpus: async () => web, corpusContract: () => "prepared-guidance-v1" });
  const oldEnv = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]])); Object.assign(process.env, env);
  let writes = 0, verifies = 0;
  try {
    const answer = await writeEvidenceAnswer(execution.data, execution.web, messages, "en", signal, true, async (system, history, schema) => {
      if (!system.startsWith("Validate")) { writes++; return checkedModelOutput(schema, captured.draft, "openai"); }
      verifies++;
      const input = JSON.parse(history[0].content), restored = restoreStatementSupportText(input.statements);
      assert.deepEqual(restored, captured.input.statements);
      assert.ok(restored[2].cells instanceof Array && restored[2].cells[0].includes("filled in and signed by your spouse"));
      assert.ok(String(restored[2].support[0].text).includes("your spouse or partner must fill in and sign"));
      // Synthetic rejection tests control flow, not whether a real verifier catches the role error.
      return checkedModelOutput(schema, { result: { valid: false, issues: ["The supplement signer is swapped between applicant and sponsor."], reason: "Offline role-rejection regression", grounded: false, relevant: true, natural: true, coverageAccurate: true, rolesPreserved: false, conditionsPreserved: true } }, "openai");
    }, undefined, execution.outcomes, undefined, undefined, execution.bindings);
    assert.equal(writes, 2); assert.equal(verifies, 2);
    assert.ok(answer.markdown.includes("Original excerpt:"));
    assert.ok(!answer.markdown.includes("filled in and signed by your spouse"));
  } finally { for (const [key, value] of Object.entries(oldEnv)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } }
});
