import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { Client } from "pg";
import type { ChatMessage } from "../../src/lib/brain/chat-contract";
import type { Criterion } from "../../src/lib/brain/criteria-plan";
import { readCriteriaCorpus } from "../../src/lib/brain/criteria-corpus";
import { preparedCorpus, preparedQueries } from "../../src/lib/brain/prepared-session";
import { canonicalPreparation } from "../../src/lib/brain/prepared-catalogue";
import { semanticCatalogueVersion } from "../../src/lib/brain/semantic-catalogue";

const base: Criterion = {
  needIndex: 1, need: "Applicant steps", concept: "guidance.saved", operation: "explain",
  direction: "none", areas: [], year: "latest", detail: "", limit: 5,
  timeComparison: "same-period", rankBy: "value",
  query: "First employed person permit applicant and employer steps",
  finnishQuery: "Ensimmäinen työntekijän oleskelulupa hakijan ja työnantajan tehtävät",
};
const captions = [
  "EU:n ulkopuolinen hakija: tehtävät", "Заявитель вне ЕС/ЕЭЗ: действия",
  "https://example.fi/private", "private@example.fi", "ID 123456", 'site:example.fi "query"',
];
const fullQuestion = "I am not an EU or EEA citizen. I am outside Finland and have a job offer. How do I apply for my first residence permit for an employed person? Please explain my next steps and what my employer needs to do.";
const contexts: (ChatMessage[] | undefined)[] = [
  undefined,
  [{ role: "user", content: fullQuestion }],
  [{ role: "user", content: "My account is private@example.fi" }],
  [{ role: "user", content: "How do I apply for a first employed person permit?" },
   { role: "user", content: "And what must my employer do?" }],
];

// Real prepared reader, with synthetic publication metadata only. Stop at the
// actual embedding boundary: no model, database connection or embedding is used.
function publicationFixture() {
  const hash = (value: unknown) => createHash("sha256").update(canonicalPreparation(value)).digest("hex");
  const generation = "qwen-" + "a".repeat(24);
  const binding = { version: 1, generation, space: "fixture", archiveHash: "fixture", snapshot: { datasets: [], weather: [], ptv: [] } };
  const id = hash(binding).slice(0, 24), reads: unknown[] = [];
  const db = { query: async (sql: string, values?: string[]) => {
    reads.push({ sql, values });
    if (sql.includes("octet_length")) {
      const payload = values![0].endsWith(":binding") ? binding : { id, generation, status: "prepared-for-review", semanticCatalogueVersion };
      return { rows: [{ value: JSON.stringify({ payload, hash: hash(payload) }) }] };
    }
    if (sql.includes("BrainCorpusGeneration")) return { rows: [{ space: "fixture", archiveHash: "fixture", state: "indexed" }] };
    return { rows: [] };
  } } as unknown as Client;
  return { db, ref: { generation, id }, reads };
}

void test("legacy reader never sends a caption into cache/source queries, including no-history and private/long-question fallbacks", async () => {
  for (const need of captions) for (const messages of contexts) {
    let captured: unknown;
    await readCriteriaCorpus({ ...base, need }, AbortSignal.timeout(1000), {
      newest: async () => new Date(), hits: async plan => { captured = plan; return []; }, page: async () => undefined,
    }, messages);
    const plan = captured as { query: string; finnishQuery: string; originalQuery: string };
    assert.equal(plan.query, base.query); assert.equal(plan.finnishQuery, base.finnishQuery);
    assert.ok(!JSON.stringify(plan).includes(need));
    if (!messages || messages[0].content === fullQuestion || messages[0].content.includes("@")) assert.equal(plan.originalQuery, base.query);
  }
});

void test("prepared reader embeds only validated queries even when original context needs a fallback", async () => {
  for (const need of captions) for (const messages of contexts.filter((m): m is ChatMessage[] => !!m)) {
    const fixture = publicationFixture(); let captured: string[] = [];
    await assert.rejects(() => preparedCorpus(fixture.db, fixture.ref, { ...base, need }, messages, AbortSignal.timeout(1000), {
      generate: async () => { throw Error("NO_MODEL"); },
      embed: async queries => { captured = queries; throw Error("EMBED_BOUNDARY_CAPTURED"); },
    }), /EMBED_BOUNDARY_CAPTURED/);
    assert.ok(captured.length > 0 && captured.length <= 3);
    assert.ok(captured.includes(base.query) && captured.includes(base.finnishQuery));
    assert.ok(!JSON.stringify({ captured, reads: fixture.reads }).includes(need));
    if (messages.length > 1) assert.equal(captured[0], base.query);
    if (messages[0].content === fullQuestion || messages[0].content.includes("@")) assert.equal(captured[0], base.query);
  }
});

void test("malformed real queries fail before any corpus, cache or embedding access regardless of a harmless caption", async () => {
  for (const field of ["query", "finnishQuery"] as const) for (const invalid of captions) {
    const c = { ...base, [field]: invalid }, fixture = publicationFixture(); let accesses = 0;
    await assert.rejects(() => readCriteriaCorpus(c, AbortSignal.timeout(1000), {
      newest: async () => { accesses++; return new Date(); }, hits: async () => { accesses++; return []; }, page: async () => undefined,
    }), /WEB_QUERY/);
    await assert.rejects(() => preparedCorpus(fixture.db, fixture.ref, c, contexts[1]!, AbortSignal.timeout(1000), {
      generate: async () => { accesses++; throw Error("NO_MODEL"); }, embed: async () => { accesses++; throw Error("NO_EMBED"); },
    }), /WEB_QUERY/);
    assert.equal(accesses, 0); assert.deepEqual(fixture.reads, []);
  }
});

void test("query variants never use captions or repair malformed queries by stripping punctuation", () => {
  for (const need of captions) for (const retained of [true, false]) {
    const result = preparedQueries({ ...base, need }, "How do I apply?", retained);
    assert.ok(!result.includes(need)); assert.ok(result.every(q => q.length <= 160));
  }
  assert.throws(() => preparedQueries(base, "private@example.fi"), /WEB_QUERY/);
  assert.throws(() => preparedQueries({ ...base, finnishQuery: "EU:n ulkopuolisen hakijan ohjeet" }, "How do I apply?"), /WEB_QUERY/);
  assert.throws(() => preparedQueries({ ...base, query: "x".repeat(161) }, "How do I apply?"), /WEB_QUERY/);
});
