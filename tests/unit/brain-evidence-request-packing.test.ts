import test from "node:test";
import assert from "node:assert/strict";
import { shareEvidenceText, restoreEvidenceText, evidenceModelRequest, EvidenceRequestLimit } from "../../src/lib/brain/evidence-request-packing";
import { chatRequest, serializedChatBody } from "../../src/lib/brain/model-provider";
import { checkedModelOutput } from "../../src/lib/brain/openai-schema";
import { evidencePackets, narrationEvidence } from "../../src/lib/brain/evidence-answer";
import { writeEvidenceAnswer } from "../../src/lib/brain/evidence-writer";
import { createEvidenceDiagnosticRecorder } from "../../src/lib/brain/answer-evidence-diagnostics";
import type { WebEvidence } from "../../src/lib/brain/web-search";
import type { CriterionEvidenceBinding } from "../../src/lib/brain/criteria-executor";

// Retain the original 24k/512 packing boundaries on the legacy provider profile.
const env = { BRAIN_CHAT_PROVIDER: "cloudflare", CF_ACCOUNT_ID: "a".repeat(32), CF_AI_TOKEN: "offline-placeholder-never-dispatched" };
const passing = { valid: true, issues: [], reason: "Synthetic verdict only", grounded: true, relevant: true, natural: true, coverageAccurate: true, rolesPreserved: true };
const fact = "Kortti ei ole henkilöllisyystodistus.";
const json = <T>(value: T): T => JSON.parse(JSON.stringify(value));
async function withProvider<T>(work: () => Promise<T>): Promise<T> {
  const before = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  Object.assign(process.env, env);
  try { return await work(); }
  finally { for (const [key, value] of Object.entries(before)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } }
}
function fixture(size: number, distinct = false, fourNeeds = false) {
  const web: WebEvidence[] = Array.from({ length: fourNeeds ? 2 : 3 }, (_, index) => {
    const packetSize = fourNeeds && index === 1 ? 491 : size;
    const prefix = distinct ? ["Public A. ", "Public B. ", "Public C. "][index] : "";
    const body = (prefix + (fact + " ").repeat(packetSize)).slice(0, packetSize - 2);
    const passages = [body.slice(0, Math.floor(body.length / 2)), body.slice(Math.floor(body.length / 2))];
    return { url: "https://www.kela.fi/fixture-" + index, title: "Synthetic saved-public fixture", quote: passages[0], passages, scopeVerified: true, savedState: "snapshot", retrievedAt: "2026-11-01T00:00:00.000Z", sourceUpdatedAt: null };
  });
  const bindings: CriterionEvidenceBinding[] = Array.from({ length: fourNeeds ? 4 : 3 }, (_, index) => ({ needIndex: index + 1, need: "Requested fact " + index, status: "evidence", data: [], web: [fourNeeds && index > 0 ? 1 : index] }));
  const draft = { coverage: "complete", blocks: [{ kind: "paragraph", headers: [], rows: bindings.map(binding => ({ cells: [fact], evidence: [binding.web[0] + 1], needs: [binding.needIndex] })) }] };
  return { web, bindings, draft };
}
async function run(size: number, distinct = false, reject: "never" | "once" | "always" = "never", fourNeeds = false) {
  const f = fixture(size, distinct, fourNeeds), canonical = evidencePackets([], f.web, f.bindings), requests: { stage: string; bytes: number; shared: boolean }[] = [], logs: Record<string, unknown>[] = [];
  let checks = 0;
  const recorder = createEvidenceDiagnosticRecorder("00000000-0000-4000-8000-000000000001", line => logs.push(JSON.parse(line)));
  const result = await writeEvidenceAnswer([], f.web, [{ role: "user", content: "Explain the three requested facts." }], "fi", AbortSignal.timeout(5000), true, async (system, history, schema) => {
    const stage = system.startsWith("Validate") ? "verify" : "write", input = JSON.parse(history[0].content);
    const expected = stage === "write" ? narrationEvidence(canonical) : canonical.map(({ id, kind, text, snapshot, needs }) => ({ id, kind, text, snapshot, needs }));
    assert.deepEqual(restoreEvidenceText(input.evidence), json(expected), "every original text, owner and packet metadata survives the wire representation");
    const body = serializedChatBody(env, [{ role: "system", content: system }, ...history], schema);
    assert.equal(body, chatRequest({ ...env, OPENAI_API_KEY: "offline-placeholder-never-dispatched" }, [{ role: "system", content: system }, ...history], schema).body);
    assert.equal(JSON.parse(body).max_completion_tokens, 512);
    requests.push({ stage, bytes: Buffer.byteLength(body), shared: input.evidence.some((row: object) => Object.hasOwn(row, "sameTextAsEvidence")) });
    if (stage === "write") return checkedModelOutput(schema, f.draft);
    const verdict = reject === "always" || reject === "once" && checks === 0 ? { ...passing, valid: false, rolesPreserved: false, issues: ["Synthetic actor rejection"], reason: "Synthetic actor mismatch" } : passing;
    checks++;
    return checkedModelOutput(schema, { result: verdict });
  }, undefined, [], undefined, recorder, f.bindings);
  recorder.finish("completed");
  return { result, requests, logs, canonical };
}

void test("pure preflight includes actual trust/model/strict-schema bytes without credentials", () => {
  const schema = { anyOf: [{ type: "object", additionalProperties: false, required: ["ok"], properties: { ok: { const: true } } }] };
  const messages = [{ role: "user", content: "Public fixture" }], body = serializedChatBody(env, messages, schema);
  assert.equal(body, chatRequest({ ...env, OPENAI_API_KEY: "offline-placeholder" }, messages, schema).body);
  assert.deepEqual(JSON.parse(body).response_format.json_schema.schema, schema);
  assert.throws(() => serializedChatBody(env, [{ role: "user", content: "x".repeat(24000) }], schema), /CONTEXT_LIMIT/);
  assert.throws(() => chatRequest({}, [{ role: "forged", content: "Untrusted" }], schema), /MODEL_MESSAGE_ROLE/);
  for (const providerEnv of [
    { BRAIN_CHAT_PROVIDER: "openai", BRAIN_OPENAI_ENABLED: "true", OPENAI_API_KEY: "offline-placeholder" },
    { BRAIN_CHAT_PROVIDER: "cloudflare", CF_ACCOUNT_ID: "a".repeat(32), CF_AI_TOKEN: "offline-placeholder" },
    { BRAIN_CHAT_PROVIDER: "ollama", APP_ENV: "local" },
  ]) assert.equal(serializedChatBody(providerEnv, messages, schema), chatRequest(providerEnv, messages, schema).body);
  let secretReads = 0;
  const noSecrets = { ...env, get OPENAI_API_KEY(): string { secretReads++; throw Error("DO_NOT_READ"); } };
  assert.equal(serializedChatBody(noSecrets, messages, schema), body);
  assert.equal(secretReads, 0);
  const input = { evidence: [{ id: 1, text: "Public fixture" }], question: "Original task" };
  const unchanged = evidenceModelRequest(env, "Original instructions", input, schema);
  assert.equal(unchanged.system, "Original instructions");
  assert.deepEqual(unchanged.messages, [{ role: "user", content: JSON.stringify(input) }]);
});
void test("exact text sharing preserves independent IDs, kinds, snapshots, tables and owners", () => {
  const rows = [{ id: 1, kind: "official", text: "Same public text", snapshot: { retrievedAt: "2026-11-01" }, needs: [1], tables: undefined }, { id: 2, kind: "context", text: "Same public text", snapshot: { retrievedAt: "2026-11-02" }, needs: [2], tables: [{ headers: ["Name"], orderedLabels: [["A"]] }] }];
  const before = structuredClone(rows), packed = shareEvidenceText(rows);
  assert.ok("sameTextAsEvidence" in packed[1]);
  assert.equal(packed[1].sameTextAsEvidence, 1);
  assert.deepEqual(restoreEvidenceText(packed), rows);
  assert.deepEqual(rows, before);
  assert.deepEqual(shareEvidenceText([{ id: 1, text: "A" }, { id: 2, text: "A " }]), [{ id: 1, text: "A" }, { id: 2, text: "A " }]);
});
void test("missing, forward, chained, duplicate and mixed references or getters fail without reading accessors", () => {
  for (const rows of [
    [{ id: 1, sameTextAsEvidence: 2 }],
    [{ id: 1, text: "A" }, { id: 2, sameTextAsEvidence: 1 }, { id: 3, sameTextAsEvidence: 2 }],
    [{ id: 1, text: "A" }, { id: 2, sameTextAsEvidence: 1 }, { id: 2, sameTextAsEvidence: 1 }],
    [{ id: 1, text: "A", sameTextAsEvidence: 1 }],
    [{ id: 1, text: "A", privateField: "never copied" }],
  ]) assert.throws(() => restoreEvidenceText(rows as never), /EVIDENCE_PACKING_INVALID/);
  let reads = 0;
  const row = { id: 1, get text() { reads++; return "PRIVATE"; } };
  assert.throws(() => shareEvidenceText([row]), /EVIDENCE_PACKING_INVALID/);
  const array = [row]; Object.defineProperty(array, "0", { get() { reads++; return row; } });
  assert.throws(() => restoreEvidenceText(array), /EVIDENCE_PACKING_INVALID/);
  assert.equal(reads, 0);
});
void test("three3500-character packets keep fitting writer and formerly oversized verifier within the unchanged cap", async () => withProvider(async () => {
  const actual = await run(3500);
  assert.deepEqual(actual.requests.map(row => row.stage), ["write", "verify"]);
  assert.equal(actual.requests[0].shared, false, "normal fitting request stays byte-identical");
  assert.equal(actual.requests[1].shared, true);
  assert.ok(actual.requests.every(row => row.bytes <= 24000));
  assert.ok(actual.result.markdown.includes(fact));
  assert.equal(actual.result.sources.length, 3);
}));
void test("three4000-character packets pack before the formerly failing first writer without losing facts or sources", async () => withProvider(async () => {
  const actual = await run(4000);
  assert.deepEqual(actual.requests.map(row => row.stage), ["write", "verify"]);
  assert.ok(actual.requests.every(row => row.shared && row.bytes <= 24000));
  assert.equal(actual.result.sources.length, 3);
  assert.ok(actual.result.markdown.includes(fact));
}));
void test("irreducible oversized writer makes zero model calls; oversized verifier never buys a second doomed writer", async () => withProvider(async () => {
  const first = await run(4000, true);
  assert.equal(first.requests.length, 0);
  assert.ok(first.result.markdown.includes("Osittaista tietoa"));
  const verify = await run(3500, true);
  assert.deepEqual(verify.requests.map(row => row.stage), ["write"]);
  assert.ok(verify.logs.some(row => row.stage === "writer-outcome" && row.phase === "verification" && row.outcome === "failed" && row.code === "CONTEXT_LIMIT"));
  assert.ok(verify.result.markdown.includes("Osittaista tietoa"));
}));
void test("sharing does not bypass rejection or add attempts; checked feedback still permits a successful existing retry", async () => withProvider(async () => {
  const rejected = await run(4000, false, "always");
  assert.equal(rejected.requests.length, 4);
  assert.ok(rejected.result.markdown.includes("Osittaista tietoa"));
  const repaired = await run(4000, false, "once");
  assert.equal(repaired.requests.length, 4);
  assert.ok(!repaired.result.markdown.includes("Osittaista tietoa"));
}));
void test("small two-packet/four-need negative-fact control stays expanded, including rejecting-verdict behavior", async () => withProvider(async () => {
  const accepted = await run(790, false, "never", true);
  assert.deepEqual(accepted.canonical.map(packet => packet.text.length), [790, 491]);
  assert.equal(accepted.requests.length, 2);
  assert.ok(accepted.requests.every(row => !row.shared));
  assert.equal(accepted.result.sources.length, 2);
  const rejected = await run(790, false, "always", true);
  assert.equal(rejected.requests.length, 4);
  assert.ok(rejected.requests.every(row => !row.shared));
  assert.ok(rejected.result.markdown.includes("Osittaista tietoa"));
}));
void test("packing never declares a distinct oversized catalogue equivalent", () => {
  assert.throws(() => evidenceModelRequest(env, "x".repeat(24000), { evidence: [{ id: 1, text: "Different A" }, { id: 2, text: "Different B" }] }, {}), EvidenceRequestLimit);
});
