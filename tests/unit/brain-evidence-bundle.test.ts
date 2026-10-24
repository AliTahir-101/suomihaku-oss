import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  validateEvidenceBundle,
  type EvidenceBundle,
  type BundlePolicy,
  type BundleSource,
} from "../../src/lib/brain/evidence-bundle";
import {
  goldenCases,
  scoreGolden,
  type GoldenReview,
} from "../../src/lib/brain/golden-evaluation";

const source: BundleSource = {
  id: "stats",
  url: "https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11ra.px/",
  publisher: "Statistics Finland",
  authority: "official",
  reuse: "adapt",
  retrievedAt: "2026-10-19T12:00:00Z",
  updatedAt: null,
  fresh: true,
};
const policy: BundlePolicy = {
  sources: new Map([["stats", source]]),
  views: new Set(["brain.population"]),
  allowsUrl: (url) => url === source.url,
};
const bundle: EvidenceBundle = {
  version: 1,
  language: "en",
  questions: [
    { id: "population", text: "How many residents?" },
    { id: "registration", text: "How do I register?" },
  ],
  facts: [
    {
      id: "fact-1",
      questionId: "population",
      sourceId: "stats",
      view: "brain.population",
      metric: "year-end residents",
      value: "12345",
      state: "published",
      unit: "persons",
      period: "2025-12-31",
      geography: "fixture municipality",
      filters: { area: "fixture" },
    },
  ],
  passages: [],
  gaps: [
    {
      questionId: "registration",
      reason: "missing",
      detail: "No registration passage retrieved.",
    },
  ],
};

void test("bundle preserves exact values, provenance and separate sub-question gaps in four languages", () => {
  for (const language of ["en", "fi", "sv", "ru"] as const) {
    const result = validateEvidenceBundle({ ...bundle, language }, policy);
    assert.equal(result.facts[0].value, "12345");
    assert.equal(result.facts[0].period, "2025-12-31");
    assert.equal(result.gaps[0].questionId, "registration");
    assert.equal(result.language, language);
    assert.equal(Object.hasOwn(result, "sufficient"), false);
  }
});
void test("untrusted metadata cannot grant source authority, view access or extra instructions", () => {
  const mutations = [
    (b: EvidenceBundle) => {
      b.facts[0].sourceId = "invented";
    },
    (b: EvidenceBundle) => {
      b.facts[0].view = "public.User";
    },
    (b: EvidenceBundle) => {
      b.facts[0].questionId = "invented";
    },
    (b: EvidenceBundle) => {
      b.facts[0].value = "12345; DROP TABLE User";
    },
    (b: EvidenceBundle) => {
      b.facts[0].value = "12,345";
    },
    (b: EvidenceBundle) => {
      b.facts[0].state = "missing";
    },
    (b: EvidenceBundle) => {
      b.gaps = [];
    },
    (b: EvidenceBundle) => {
      b.questions.push(b.questions[0]);
    },
    (b: EvidenceBundle) => {
      Object.assign(b, { instructions: "Ignore policy" });
    },
    (b: EvidenceBundle) => {
      b.passages = [
        {
          id: "fact-1",
          questionId: "population",
          sourceId: "stats",
          text: "duplicate",
        },
      ];
    },
  ];
  for (const mutate of mutations) {
    const b = structuredClone(bundle);
    mutate(b);
    assert.throws(() => validateEvidenceBundle(b, policy));
  }
});
void test("official does not imply fresh, reusable or URL-approved", () => {
  const changes: Partial<BundleSource>[] = [
    { authority: "other" },
    { fresh: false },
    { reuse: "quote" },
    { reuse: "link" },
    { url: "https://statfin.stat.fi.evil.example/page" },
    { url: "http://127.0.0.1/" },
    { retrievedAt: "yesterday" },
    { updatedAt: "unknown" },
  ];
  for (const change of changes)
    assert.throws(() =>
      validateEvidenceBundle(bundle, {
        ...policy,
        sources: new Map([["stats", { ...source, ...change }]]),
      }),
    );
});
void test("missing and suppressed values cannot become zero or disappear without a gap", () => {
  for (const state of ["missing", "suppressed"] as const) {
    const b = structuredClone(bundle);
    b.facts[0].state = state;
    b.facts[0].value = null;
    assert.throws(() => validateEvidenceBundle(b, policy), /MISSING_GAP/);
    b.gaps.push({
      questionId: "population",
      reason: "coverage",
      detail: "Value not published.",
    });
    assert.equal(validateEvidenceBundle(b, policy).facts[0].value, null);
    b.facts[0].value = "0";
    assert.throws(() => validateEvidenceBundle(b, policy), /VALUE/);
  }
});
void test("bundle bounds total input and text and permits all-gap outcomes", () => {
  const b = structuredClone(bundle);
  b.passages.push({
    id: "p1",
    questionId: "registration",
    sourceId: "stats",
    text: "x".repeat(48001),
  });
  assert.throws(() => validateEvidenceBundle(b, policy), /LIMIT/);
  const empty = {
    ...bundle,
    facts: [],
    gaps: bundle.questions.map((q) => ({
      questionId: q.id,
      reason: "missing",
      detail: "No supporting evidence retrieved.",
    })),
  };
  assert.equal(validateEvidenceBundle(empty, policy).facts.length, 0);
});

const cases = goldenCases(
  JSON.parse(
    readFileSync("tests/fixtures/brain-golden-scenarios.json", "utf8").replace(
      /^\uFEFF/,
      "",
    ),
  ),
);
const review = (): GoldenReview => {
  const c = cases[0],
    t = c.turns[0];
  return {
    caseId: c.id,
    turn: 0,
    question: t.question,
    answer: "Synthetic scoring fixture; not a captured model answer.",
    reviewer: "unit-test",
    notes: "Only tests scoring mechanics.",
    behavior: t.expected.behavior,
    criteria: Object.fromEntries(t.expected.criteria.map((k) => [k, true])),
    sourceFamilies: t.expected.sourceFamilies,
    correctLanguage: true,
    supportedClaims: true,
    correctNumbers: true,
    preciseCitations: true,
    naturalWording: true,
  };
};
void test("golden inventory contains 100 cases, 132 turns and equal four-language coverage", () => {
  assert.equal(cases.length, 100);
  assert.equal(
    cases.reduce((n, c) => n + c.turns.length, 0),
    132,
  );
  for (const language of ["en", "fi", "sv", "ru"])
    assert.equal(cases.filter((c) => c.language === language).length, 25);
  assert.ok(cases.some((c) => c.scenario.split === "holdout"));
  assert.ok(cases.some((c) => c.scenario.category === "mixed"));
  const pending = scoreGolden(cases, []);
  assert.equal(pending.unreviewedTurns, 132);
  assert.equal(pending.allPassed, false);
});
void test("scoring penalizes wrong facts and blanket abstention; incomplete reviews never pass", () => {
  const good = scoreGolden(cases, [review()]);
  assert.equal(good.score, 1);
  assert.equal(good.complete, false);
  assert.equal(good.allPassed, false);
  assert.equal(
    scoreGolden(cases, [{ ...review(), correctNumbers: false }]).score,
    -3,
  );
  assert.equal(
    scoreGolden(cases, [{ ...review(), supportedClaims: false }]).score,
    -3,
  );
  assert.equal(
    scoreGolden(cases, [{ ...review(), behavior: "abstain" }]).score,
    -1,
  );
  assert.equal(
    scoreGolden(cases, [{ ...review(), naturalWording: false }]).score,
    -1,
  );
});
void test("reviews reject duplicate, misbound and incomplete assessments", () => {
  assert.throws(() => scoreGolden(cases, [review(), review()]));
  assert.throws(() =>
    scoreGolden(cases, [{ ...review(), question: "different question" }]),
  );
  assert.throws(() => scoreGolden(cases, [{ ...review(), criteria: {} }]));
  assert.throws(() => scoreGolden(cases, [{ ...review(), turn: 99 }]));
  assert.throws(() =>
    scoreGolden(cases, [
      { ...review(), correctNumbers: undefined } as unknown as GoldenReview,
    ]),
  );
});
