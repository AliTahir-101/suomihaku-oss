import test from "node:test";
import assert from "node:assert/strict";
import {
  createJevDecisionModel,
  decisionRequest,
  checkedDecision,
  JEV_MODEL,
  type DecisionTask,
  type DecisionModel,
} from "../../src/lib/brain/decision-provider";
import { selectSourceIds } from "../../src/lib/brain/decision-selection";
import { resolveRankingOrder } from "../../src/lib/brain/analytical-options";
import { resolveExtremumPreference } from "../../src/lib/brain/preference-order";
import { scopedSourceEvidence } from "../../src/lib/brain/source-ranking";
import { reviewCost } from "../../scripts/brain-production-review-budget";
const env = {
  APP_ENV: "local",
  BRAIN_DECISION_PROVIDER: "neon-jev",
  NEON_AI_GATEWAY_BASE_URL: "https://ep-example-endpoint.eu-central-1.aws.neon.tech",
  NEON_AI_GATEWAY_TOKEN: "test",
};
const task: DecisionTask = {
  purpose: "ranking-order",
  instructions: "Choose order",
  state: { question: "sort" },
  options: { value: "Counts", retain: "Keep ordering" },
};
const body = (overrides: object = {}) => ({
  model: "jev-1.14.0",
  answers: {
    decision: {
      type: "choice",
      choice: "value",
      confidence: 0.95,
      probabilities: { value: 0.95, retain: 0.05 },
      ...overrides,
    },
  },
  usage: { input_tokens: 50, output_tokens: 20 },
});
const signal = () => AbortSignal.timeout(2000);
void test("Jev pin, dedicated endpoint and local review-only gate", () => {
  const r = decisionRequest(env, task);
  assert.equal(JSON.parse(r.body).model, JEV_MODEL);
  assert.ok(r.url.endsWith("/typesafe/v1/systemone"));
  for (const changes of [
    { APP_ENV: "production" },
    { BRAIN_DECISION_PROVIDER: "off" },
    { NEON_AI_GATEWAY_BASE_URL: "https://attacker.test/" },
    { NEON_AI_GATEWAY_BASE_URL: "https://contributor@example.test" },
    { NEON_AI_GATEWAY_BASE_URL: "https://ep-example-endpoint.eu-central-1.aws.neon.tech/evil" },
    { NEON_AI_GATEWAY_TOKEN: "" },
  ])
    assert.throws(() => decisionRequest({ ...env, ...changes }, task));
  assert.throws(() =>
    decisionRequest(env, { ...task, state: "x".repeat(24001) }),
  );
});
void test("choices, probabilities, usage and model identity are checked", () => {
  assert.equal(checkedDecision(body(), task.options).result?.choice, "value");
  for (const value of [
    body({ choice: "execute-sql" }),
    body({ probabilities: { value: 1 } }),
    body({ confidence: NaN }),
    body({ probabilities: { value: 0.1, retain: 0.9 } }),
    { ...body(), model: "other" },
    { ...body(), usage: { input_tokens: -1, output_tokens: 1 } },
  ])
    assert.throws(() => checkedDecision(value, task.options));
  assert.equal(
    checkedDecision(
      body({ confidence: 0.5, probabilities: { value: 0.6, retain: 0.4 } }),
      task.options,
    ).result,
    null,
  );
});
void test("durable reservation precedes fetch and rejected budget cannot fall through", async () => {
  const events: string[] = [];
  const model = createJevDecisionModel(env, {
    reserve: async () => {
      events.push("reserve");
    },
    fetch: async () => {
      events.push("fetch");
      return Response.json(body());
    },
  });
  assert.equal((await model(task, signal()))?.choice, "value");
  assert.deepEqual(events, ["reserve", "fetch"]);
  let fetched = false;
  const denied = createJevDecisionModel(env, {
    reserve: async () => {
      throw Error("REVIEW_BUDGET_LIMIT");
    },
    fetch: async () => {
      fetched = true;
      return Response.json(body());
    },
  });
  await assert.rejects(denied(task, signal()), /REVIEW_BUDGET_LIMIT/);
  assert.equal(fetched, false);
});
void test("provider failure returns no decision; abort never triggers a fallback", async () => {
  let count = 0;
  const unavailable = createJevDecisionModel(env, {
    reserve: async () => {},
    fetch: async () => {
      count++;
      return new Response("", { status: 429 });
    },
  });
  assert.equal(await unavailable(task, signal()), null);
  assert.equal(count, 1);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(unavailable(task, controller.signal));
  assert.equal(count, 1);
});
void test("ranking and follow-up retain replace a generation, with one uncertain fallback", async () => {
  let calls = 0;
  const generate = async () => {
    calls++;
    return { order: "change" };
  };
  const decide: DecisionModel = async () => ({
    choice: "retain",
    confidence: 1,
    probabilities: { retain: 1 },
  });
  assert.equal(
    await resolveRankingOrder(
      "And the previous year?",
      "percent-change",
      signal(),
      true,
      generate,
      decide,
    ),
    "percent-change",
  );
  assert.equal(calls, 0);
  assert.equal(
    await resolveRankingOrder(
      "Sort",
      "value",
      signal(),
      true,
      generate,
      async () => null,
    ),
    "change",
  );
  assert.equal(calls, 1);
  assert.equal(
    await resolveExtremumPreference(
      "Other city",
      "frost",
      "lowest",
      signal(),
      true,
      generate,
      decide,
    ),
    "lowest",
  );
  assert.equal(calls, 1);
});
void test("source set selection is single-call, bounded and still goes through scope checks", async () => {
  let generations = 0,
    decisions = 0;
  const generate = async () => {
    generations++;
    return { ids: [1] };
  };
  const selected = await selectSourceIds(
    { question: "Public guidance" },
    3,
    2,
    signal(),
    generate,
    async (task) => {
      decisions++;
      assert.equal(Object.keys(task.options).length, 7);
      return { choice: "p0_2", confidence: 1, probabilities: { p0_2: 1 } };
    },
  );
  assert.deepEqual(selected, [0, 2]);
  assert.equal(generations, 0);
  assert.equal(decisions, 1);
  const rejected = scopedSourceEvidence(
    {
      requestedAudience: "individual",
      requestedScope: "apply",
      sources: [
        {
          id: 0,
          supportingPassage: 0,
          applicability: "direct", evidenceKind: "substantive",
          evidenceScope: "employer claim",
          evidenceAudience: "employer",
          conflict: "audience",
          scopeMatches: false,
        },
      ],
    },
    [
      {
        url: "https://www.kela.fi/example",
        title: "Guidance",
        passages: ["Employer only."],
      },
    ],
  );
  assert.deepEqual(rejected, []);
  assert.deepEqual(
    await selectSourceIds({}, 3, 1, signal(), generate, async () => null),
    [1],
  );
  assert.equal(generations, 1);
  await assert.rejects(
    selectSourceIds({}, 3, 1, signal(), generate, async () => ({
      choice: "p0_2",
      confidence: 1,
      probabilities: {},
    })),
    /INVALID_DECISION/,
  );
});
void test("Jev shares review budget pricing; conservative reservation is below chat", () => {
  assert.ok(reviewCost("decision", 24000) > 0);
  assert.ok(reviewCost("decision", 24000) < reviewCost("chat", 24000));
  assert.throws(() => reviewCost("decision", 24001));
});

import { readFileSync } from "node:fs";
const fixture = JSON.parse(
  readFileSync("tests/fixtures/brain-jev-decisions.json", "utf8"),
) as {
  cases: {
    id: string;
    language: string;
    kind: string;
    question: string;
    current: string;
    expected: unknown;
  }[];
};
for (const c of fixture.cases)
  void test(
    "localized decision contract preserves input and fallback: " + c.id,
    async () => {
      let generations = 0;
      const fallback = async () => {
        generations++;
        return c.kind === "source"
          ? { ids: c.expected }
          : { order: c.expected === null ? "clarify" : c.expected };
      };
      const decline: DecisionModel = async (task) => {
        const input = JSON.stringify(task.state);
        assert.ok(
          input.includes(c.question),
          "Original localized wording must reach the decision model",
        );
        assert.ok(
          !input.includes('"expected"'),
          "Rubric must never enter inference",
        );
        if (c.kind !== "source") assert.ok(input.includes(c.current));
        return null;
      };
      const result =
        c.kind === "rank"
          ? await resolveRankingOrder(
              c.question,
              c.current as "value",
              signal(),
              true,
              fallback,
              decline,
            )
          : c.kind === "preference"
            ? await resolveExtremumPreference(
                c.question,
                "frost",
                c.current,
                signal(),
                true,
                fallback,
                decline,
              )
            : await selectSourceIds(
                { question: c.question },
                4,
                2,
                signal(),
                fallback,
                decline,
              );
      assert.deepEqual(result, c.expected);
      assert.equal(generations, 1);
    },
  );

void test("abstention retains validated probabilities for calibration without accepting it", async () => {
  const events: unknown[] = [];
  const model = createJevDecisionModel(env, {
    reserve: async () => {},
    fetch: async () =>
      Response.json(
        body({ confidence: 0.2, probabilities: { value: 0.6, retain: 0.4 } }),
      ),
    trace: (e) => events.push(e),
  });
  assert.equal(await model(task, signal()), null);
  assert.equal((events[0] as { outcome: string }).outcome, "uncertain");
  assert.deepEqual((events[0] as { assessment: unknown }).assessment, {
    choice: "value",
    confidence: 0.2,
    probabilities: { value: 0.6, retain: 0.4 },
  });
});
void test("Jev ordering options describe resolved outcomes without an overlapping retain option", async () => {
  const decide: DecisionModel = async (t) => {
    assert.equal(Object.hasOwn(t.options, "retain"), false);
    const choice = t.purpose === "ranking-order" ? "percent-change" : "lowest";
    return { choice, confidence: 1, probabilities: { [choice]: 1 } };
  };
  const noLlm = async () => {
    throw Error("UNEXPECTED_FALLBACK");
  };
  assert.equal(
    await resolveRankingOrder(
      "Change the year",
      "percent-change",
      signal(),
      true,
      noLlm,
      decide,
    ),
    "percent-change",
  );
  assert.equal(
    await resolveExtremumPreference(
      "Change the place",
      "frost",
      "lowest",
      signal(),
      true,
      noLlm,
      decide,
    ),
    "lowest",
  );
});
