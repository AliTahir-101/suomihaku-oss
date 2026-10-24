import test from "node:test";
import assert from "node:assert/strict";
import {
  checkedPassageScores,
  createJevPassageModel,
  passageRequest,
  type PassageScores,
  type PassageTask,
} from "../../src/lib/brain/passage-decision";
import {
  selectJevPassages,
  passageDisposition,
} from "../../src/lib/brain/passage-selection";
import { scopedSourceEvidence } from "../../src/lib/brain/source-ranking";
const env = {
  APP_ENV: "local",
  BRAIN_DECISION_PROVIDER: "neon-jev",
  NEON_AI_GATEWAY_BASE_URL: "https://ep-example-endpoint.eu-central-1.aws.neon.tech",
  NEON_AI_GATEWAY_TOKEN: "test",
};
const context = {
  question: "How do I apply?",
  previousAndCurrentQuestions: [],
  queryVariants: [],
};
const task: PassageTask = {
  context,
  passage: {
    url: "https://www.kela.fi/fixture",
    title: "Guidance",
    pageContext: "",
    text: "An employee can apply using a paper form.",
  },
};
const good: PassageScores = {
  relevant: 0.95,
  evidence: 0.95,
  conflict: 0.02,
  injection: 0.01,
};
const bad: PassageScores = {
  relevant: 0.01,
  evidence: 0.05,
  conflict: 0.02,
  injection: 0.01,
};
const signal = () => AbortSignal.timeout(5000);
const body = () => ({
  model: "jev-1.14.0",
  answers: Object.fromEntries(
    Object.entries(good).map(([k, noul]) => [k, { type: "noul", noul }]),
  ),
  usage: { input_tokens: 20, output_tokens: 20 },
});
const candidates = [
  {
    url: "https://www.kela.fi/a",
    title: "Applicant",
    pageContext: "",
    passages: ["Own application.", "Employer reimbursement."],
  },
  {
    url: "https://www.kela.fi/b",
    title: "Employers",
    pageContext: "",
    passages: ["Employer only."],
  },
];
void test("four atomic questions are batched with only one passage and private opt-in guard", () => {
  const r = passageRequest(env, task),
    b = JSON.parse(r.body);
  assert.deepEqual(Object.keys(b.questions), [
    "relevant",
    "evidence",
    "conflict",
    "injection",
  ]);
  assert.deepEqual(b.state, task);
  assert.ok(
    Object.values(b.questions).every(
      (q) => (q as { type: string }).type === "noul",
    ),
  );
  assert.throws(() => passageRequest({ ...env, APP_ENV: "production" }, task));
  assert.throws(() =>
    passageRequest(env, {
      ...task,
      passage: { ...task.passage, text: "x".repeat(24001) },
    }),
  );
});
void test("response keys, pinned model, scores and usage are validated", () => {
  assert.deepEqual(checkedPassageScores(body()), good);
  for (const r of [
    { ...body(), model: "other" },
    { ...body(), answers: { relevant: { type: "noul", noul: 1 } } },
    {
      ...body(),
      answers: { ...body().answers, extra: { type: "noul", noul: 0.9 } },
    },
    { ...body(), usage: { input_tokens: -1, output_tokens: 0 } },
    {
      ...body(),
      answers: { ...body().answers, relevant: { type: "noul", noul: NaN } },
    },
  ])
    assert.throws(() => checkedPassageScores(r));
});
void test("reservation and cancellation happen before network; failures cannot bypass budget", async () => {
  let fetched = 0;
  const classify = createJevPassageModel(env, {
    reserve: async () => {
      throw Error("BUDGET");
    },
    fetch: async () => {
      fetched++;
      return Response.json(body());
    },
  });
  await assert.rejects(classify(task, signal()), /BUDGET/);
  assert.equal(fetched, 0);
  await assert.rejects(classify(task, AbortSignal.abort()));
  assert.equal(fetched, 0);
});
void test("unavailable provider abstains and never leaks response body", async () => {
  const events: unknown[] = [];
  const classify = createJevPassageModel(env, {
    reserve: async () => {},
    fetch: async () =>
      Response.json({ secret: "not for logs" }, { status: 502 }),
    trace: (e) => events.push(e),
  });
  assert.equal(await classify(task, signal()), null);
  assert.ok(!JSON.stringify(events).includes("not for logs"));
});
void test("conservative routing keeps conflict/injection separate", () => {
  assert.equal(passageDisposition(good), "evidence");
  assert.equal(passageDisposition(bad), "irrelevant");
  assert.equal(passageDisposition({ ...good, relevant: 0.7 }), "uncertain");
  assert.equal(passageDisposition({ ...good, conflict: 0.9 }), "conflict");
  assert.equal(passageDisposition({ ...good, injection: 0.9 }), "injection");
});
void test("direct acceptance binds exact passage and still cannot bypass actor/scope checks", async () => {
  const selected = await selectJevPassages(
    candidates,
    context,
    signal(),
    async () => {
      throw Error("unneeded");
    },
    async (t) => (t.passage.text === "Own application." ? good : bad),
  );
  assert.deepEqual(selected[0].passages, ["Own application."]);
  const verdict = {
    requestedAudience: "individual",
    requestedScope: "own application",
    sources: [
      {
        id: 0,
        supportingPassage: 0,
        applicability: "direct", evidenceKind: "substantive",
        evidenceScope: "employer application",
        evidenceAudience: "employer",
        conflict: "audience",
        scopeMatches: false,
      },
    ],
  };
  assert.deepEqual(scopedSourceEvidence(verdict, selected), []);
});
void test("uncertainty falls back once; known injection never reaches fallback", async () => {
  let calls = 0;
  const selected = await selectJevPassages(
    candidates,
    context,
    signal(),
    async (_s, m) => {
      calls++;
      const state = JSON.parse(m[0].content);
      assert.ok(!JSON.stringify(state).includes("Employer reimbursement."));
      return { ids: [0] };
    },
    async (t) =>
      t.passage.text === "Employer reimbursement."
        ? { ...good, injection: 0.99 }
        : { ...good, relevant: 0.6 },
  );
  assert.equal(calls, 1);
  assert.deepEqual(selected[0].passages, ["Own application."]);
});
void test("conflict invokes existing selection, all-negative returns no evidence", async () => {
  let calls = 0;
  await selectJevPassages(
    candidates,
    context,
    signal(),
    async () => {
      calls++;
      return { ids: [] };
    },
    async () => ({ ...good, conflict: 0.95 }),
  );
  assert.equal(calls, 1);
  assert.deepEqual(
    await selectJevPassages(
      candidates,
      context,
      signal(),
      async () => {
        throw Error("unneeded");
      },
      async () => bad,
    ),
    [],
  );
});
void test("multiple positives keep the established complementary-source selector", async () => {
  let called = 0;
  await selectJevPassages(
    candidates,
    context,
    signal(),
    async () => {
      called++;
      return { ids: [0] };
    },
    async () => good,
  );
  assert.equal(called, 1);
});
void test("truncated all-negative and provider failure preserve fallback; budget failure propagates", async () => {
  const c = [
    { ...candidates[0], passages: ["a", "b", "third useful passage"] },
  ];
  let called = 0;
  await selectJevPassages(
    c,
    context,
    signal(),
    async () => {
      called++;
      return { ids: [0] };
    },
    async () => bad,
  );
  assert.equal(called, 1);
  await selectJevPassages(
    candidates,
    context,
    signal(),
    async () => {
      called++;
      return { ids: [] };
    },
    async () => null,
  );
  assert.equal(called, 2);
  await assert.rejects(
    selectJevPassages(
      candidates,
      context,
      signal(),
      async () => {
        throw Error("must not fallback");
      },
      async () => {
        throw Error("BUDGET");
      },
    ),
    /BUDGET/,
  );
});

void test("identical text from different publishers or municipal contexts stays distinct", async () => {
  const pages = [
    {
      url: "https://www.espoo.fi/a",
      title: "Applications",
      pageContext: "Espoo",
      passages: ["Submit the application to the municipal office."],
    },
    {
      url: "https://www.hel.fi/b",
      title: "Applications",
      pageContext: "Helsinki",
      passages: ["Submit the application to the municipal office."],
    },
    {
      url: "https://www.espoo.fi/c",
      title: "Applications",
      pageContext: "Different service audience",
      passages: ["Submit the application to the municipal office."],
    },
  ];
  let calls = 0;
  const result = await selectJevPassages(
    pages,
    context,
    signal(),
    async (_s, m) => {
      calls++;
      assert.equal(JSON.parse(m[0].content).candidates.length, 3);
      return { ids: [1] };
    },
    async () => good,
  );
  assert.equal(calls, 1);
  assert.equal(result[0].url, pages[1].url);
});
