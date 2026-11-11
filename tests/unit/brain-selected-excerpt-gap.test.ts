import test from "node:test";
import assert from "node:assert/strict";
import { modelCallBudget } from "../../src/lib/brain/model-call-budget";
import { executeCriteria, renderCriteriaCoverage, type CriterionOutcome } from "../../src/lib/brain/criteria-executor";
import { PreparedPassageContractError } from "../../src/lib/brain/prepared-passage-scope";
import { semanticCatalogueVersion } from "../../src/lib/brain/semantic-catalogue";
import { writeEvidenceAnswer } from "../../src/lib/brain/evidence-writer";
import { checkedModelOutput } from "../../src/lib/brain/openai-schema";
import { chatRequest } from "../../src/lib/brain/model-provider";
import type { CriteriaPlan, Criterion } from "../../src/lib/brain/criteria-plan";

const criterion: Criterion = { needIndex: 1, need: "Requested access details", concept: "guidance.saved", operation: "explain", direction: "none", areas: [], year: "latest", detail: "", limit: 5, timeComparison: "same-period", rankBy: "value", query: "Public service access details", finnishQuery: "Julkisen palvelun käyttöohjeet" };
const plan: CriteriaPlan = { version: semanticCatalogueVersion, goal: "Public access", criteria: [criterion] };
const web = [{ url: "https://www.kela.fi/fixture", title: "Public fixture", quote: "You can start a replacement request online.", passages: ["You can start a replacement request online."], scopeVerified: true as const, savedState: "snapshot" as const, retrievedAt: "2026-10-20T00:00:00Z", sourceUpdatedAt: null }];
const messages = [{ role: "user" as const, content: "How do I request a replacement, and what happens while waiting?" }];
const passing = { valid: true, issues: [], reason: "Synthetic contract verdict, not model-quality evidence", grounded: true, relevant: true, natural: true, coverageAccurate: true, rolesPreserved: true };
const draft = (text: string) => ({ coverage: "partial", blocks: [{ kind: "paragraph", headers: [], rows: [{ cells: [text], evidence: [1] }] }] });

void test("no selected guidance and invalid scope contracts have distinct unverified gaps, never corpus-wide absence", async () => {
  for (const language of ["en", "fi", "sv", "ru"] as const) {
    const signal = AbortSignal.timeout(5000);
    const empty = await executeCriteria(plan, language, signal, { read: async () => { throw Error("NO_DATABASE"); }, corpus: async () => [] });
    const invalid = await executeCriteria(plan, language, signal, { read: async () => { throw Error("NO_DATABASE"); }, corpus: async () => { throw new PreparedPassageContractError(); } });
    assert.equal(empty.outcomes[0].status, "no-evidence"); assert.equal(invalid.outcomes[0].status, "failed"); assert.equal(invalid.outcomes[0].failure, "validation");
    const first = renderCriteriaCoverage(empty.outcomes, language), second = renderCriteriaCoverage(invalid.outcomes, language);
    assert.ok(first.length > criterion.need.length); assert.ok(second.length > criterion.need.length); assert.notEqual(first, second);
    for (const unsafe of ["No matching evidence found in the saved data", "Tallennetuista tiedoista ei löytynyt vastaavaa aineistoa", "Inget motsvarande underlag hittades i sparade data", "В сохранённых данных не найдено подходящих сведений"]) assert.ok(!first.includes(unsafe));
  }
});
void test("actual writer and verifier receive bounded-excerpt absence rules with unchanged evidence and existing retry cap", async () => {
  let writes = 0, checks = 0;
  const unsupported = "The whole saved source contains no guidance for the waiting period.";
  const checkedGap = "You can start a replacement request online. The selected excerpts do not verify the waiting period.";
  const result = await writeEvidenceAnswer([], web, messages, "en", AbortSignal.timeout(5000), true, async (system, history, schema, _signal, _admin, _tokens, _profile, purpose) => {
    assert.equal(purpose, writes === checks ? "evidence-write" : "evidence-verify");
    const payload = JSON.parse(history[0].content); assert.equal(payload.evidence[0].text, web[0].quote);
    const request = chatRequest({ BRAIN_CHAT_PROVIDER: "openai", BRAIN_OPENAI_ENABLED: "true", OPENAI_API_KEY: "offline-placeholder" }, [{ role: "system", content: system }, ...history], schema, purpose);
    assert.ok(Buffer.byteLength(request.body) <= modelCallBudget("openai", purpose).maxRequestBytes); assert.equal(JSON.parse(request.body).max_completion_tokens, modelCallBudget("openai", purpose).maxCompletionTokens);
    let raw: unknown;
    if (system.startsWith("Validate")) {
      checks++; assert.match(system, /Reject source-wide absence/); assert.match(system, /selected excerpts/);
      raw = checks === 1 ? { ...passing, valid: false, grounded: false, coverageAccurate: false, issues: ["Synthetic unsupported source-wide absence"], reason: "Controlled verifier rejection" } : passing;
    } else {
      writes++; assert.match(system, /bounded selected excerpts/);
      raw = draft(writes === 1 ? unsupported : checkedGap);
    }
    return checkedModelOutput(schema, Object.hasOwn(schema, "anyOf") ? { result: raw } : raw, "openai");
  });
  assert.equal(writes, 2); assert.equal(checks, 2);
  assert.ok(!result.markdown.includes(unsupported)); assert.ok(result.markdown.includes("selected excerpts"));
});
void test("explicit negative source facts remain usable rather than being blanket-filtered", async () => {
  const negative = "This online service does not provide paper copies.";
  let calls = 0;
  const result = await writeEvidenceAnswer([], [{ ...web[0], quote: negative, passages: [negative] }], [{ role: "user", content: "Does the online service provide paper copies?" }], "en", AbortSignal.timeout(5000), true, async (system, _history, schema) => {
    calls++; const raw = system.startsWith("Validate") ? passing : draft(negative);
    return checkedModelOutput(schema, Object.hasOwn(schema, "anyOf") ? { result: raw } : raw, "openai");
  });
  assert.equal(calls, 2); assert.ok(result.markdown.includes(negative));
});
void test("mixed guidance outcome statuses remain honest prose without repeating successful parts", () => {
  const outcomes: CriterionOutcome[] = [
    { need: "Supported step", concept: "guidance.saved", status: "evidence", periods: [], caveat: "" },
    { need: "Unverified step", concept: "guidance.saved", status: "no-evidence", periods: [], caveat: "" },
    { need: "Validation gap", concept: "guidance.saved", status: "failed", failure: "validation", periods: [], caveat: "" },
  ];
  const rendered = renderCriteriaCoverage(outcomes, "en");
  assert.ok(!rendered.includes("Supported step")); assert.ok(!rendered.includes("|"));
  assert.match(rendered, /Unverified step: This part could not be verified from the selected saved passages/);
  assert.match(rendered, /Validation gap: The selected source passages could not be validated/);
  assert.doesNotMatch(rendered, /No matching evidence found in the saved data/);
});
void test("mixed statistics and guidance tables apply gap wording per row and preserve numerical wording", () => {
  const outcomes: CriterionOutcome[] = [
    { need: "Statistical value", concept: "population.total", status: "no-evidence", periods: [], caveat: "" },
    { need: "Guidance gap", concept: "guidance.saved", status: "no-evidence", periods: [], caveat: "" },
    { need: "Invalid guidance", concept: "guidance.saved", status: "failed", failure: "validation", periods: [], caveat: "" },
  ];
  const rows = renderCriteriaCoverage(outcomes, "en").split("\n").filter(line => line.startsWith("| ")).slice(-3);
  assert.equal(rows.length, 3);
  assert.match(rows[0], /No matching evidence found in the saved data/);
  assert.match(rows[1], /could not be verified from the selected saved passages/);
  assert.match(rows[2], /could not be validated for this part/);
  assert.ok(rows.slice(1).every(row => !row.includes("No matching evidence found in the saved data")));
});
