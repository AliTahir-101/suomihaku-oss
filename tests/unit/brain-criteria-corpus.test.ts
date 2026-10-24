import test from "node:test";
import assert from "node:assert/strict";
import { readCriteriaCorpus } from "../../src/lib/brain/criteria-corpus";
import type { Criterion } from "../../src/lib/brain/criteria-plan";
const criterion: Criterion = {
  needIndex: 1,
  need: "public application instructions",
  concept: "guidance.saved",
  operation: "explain",
  direction: "none",
  areas: [],
  year: "latest",
  detail: "",
  limit: 5,
  timeComparison: "same-period",
  rankBy: "value",
  query: "public application instructions",
  finnishQuery: "hakemuksen ohjeet",
};
void test("empty corpus skips retrieval but age alone never excludes saved evidence", async () => {
  let hits = 0;
  const deps = { newest: async () => null as Date | null,
    hits: async () => { hits++; return []; }, page: async () => undefined };
  assert.deepEqual(await readCriteriaCorpus(criterion, AbortSignal.timeout(1000), deps), []);
  assert.equal(hits, 0);
  for (const age of [25 * 3600000, 90 * 86400000]) {
    assert.deepEqual(await readCriteriaCorpus(criterion, AbortSignal.timeout(1000), {
      ...deps, newest: async () => new Date(Date.now() - age),
    }), []);
  }
  assert.equal(hits, 2);
});

void test("saved passages retain provenance and reject changed fingerprints", async () => {
  const { sourceFingerprint } =
    await import("../../src/lib/brain/web-cache-policy");
  const sections = [
    { heading: "Public guide", text: "A saved public guidance passage." },
  ];
  const fingerprint = sourceFingerprint(sections);
  const url = "https://www.kela.fi/kela-card";
  const now = new Date();
  const page = {
    url,
    title: "Public guide",
    fingerprint,
    sections,
    fetchedAt: now,
    checkedAt: now,
    retryAt: now,
    space: "fixture",
  };
  const hit = {
    url,
    title: page.title,
    fingerprint,
    passages: [sections[0].text],
    score: 1,
    rankScore: 1,
  };
  const deps = {
    newest: async () => now,
    hits: async () => [hit],
    page: async () => page,
  };
  const accepted = await readCriteriaCorpus(
    criterion,
    AbortSignal.timeout(1000),
    deps,
  );
  assert.equal(accepted.length, 1);
  assert.equal(accepted[0].url, url);
  assert.equal(accepted[0].retrievedAt, now.toISOString());
  assert.deepEqual(accepted[0].passages, hit.passages);
  const old = { ...page, checkedAt: new Date(Date.now() - 90 * 86400000), fetchedAt: new Date("2025-01-03T00:00:00Z") };
  const older = await readCriteriaCorpus(criterion, AbortSignal.timeout(1000), { ...deps, page: async () => old });
  assert.equal(older[0].savedState, "snapshot");
  assert.equal(older[0].retrievedAt, old.fetchedAt.toISOString());
  for (const changed of [
    { ...page, fingerprint: "changed" },
    {
      ...page,
      sections: [
        {
          heading: "Public guide",
          text: "Changed since the selected passage.",
        },
      ],
    },
    { ...page, checkedAt: new Date("invalid") },
  ]) {
    assert.deepEqual(
      await readCriteriaCorpus(criterion, AbortSignal.timeout(1000), {
        ...deps,
        page: async () => changed,
      }),
      [],
    );
  }
});

void test("scope verification receives original user context instead of a lossy model need", async () => {
  const question = "I want my partner to join me. Which benefits count toward the residence income requirement?";
  let captured: unknown;
  await readCriteriaCorpus({...criterion, need:"Which benefits count toward income"},AbortSignal.timeout(1000),{
    newest:async()=>new Date(), page:async()=>undefined,
    hits:async plan=>{captured=plan;return [];},
  },[{role:"user",content:question},{role:"user",content:"And if I receive unemployment benefits?"}]);
  const input=captured as {originalQuery:string;scopeQuestions:string[]};
  assert.equal(input.originalQuery,"And if I receive unemployment benefits?");
  assert.ok(input.scopeQuestions.includes(question));
  let privateInput: unknown;
  await readCriteriaCorpus(criterion,AbortSignal.timeout(1000),{
    newest:async()=>new Date(),page:async()=>undefined,hits:async plan=>{privateInput=plan;return [];},
  },[{role:"user",content:"My password: secret and private@example.com"}]);
  assert.deepEqual((privateInput as {scopeQuestions:string[]}).scopeQuestions,[]);
});
