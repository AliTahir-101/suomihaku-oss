import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import dictionary from "../../src/lib/brain/data-dictionary.json";
import { checkDictionary } from "../../src/lib/brain/catalogue-check";
import { toolDataContext } from "../../src/lib/brain/data-context";
import { retrieveKnowledge } from "../../src/lib/brain/knowledge";
import {
  runBrainPlan,
  validateEvidence,
} from "../../src/lib/brain/orchestrator";
const signal = new AbortController().signal;
void test("every schema field has a description and drift fails closed", () => {
  const schema = readFileSync("prisma/schema.prisma", "utf8");
  assert.deepEqual(checkDictionary(schema, dictionary), {
    tables: 38,
    columns: 327,
  });
  assert.throws(
    () =>
      checkDictionary(
        schema.replace(
          "model User {",
          "model User {\n  privateAddition String",
        ),
        dictionary,
      ),
    /UNDOCUMENTED_COLUMN/,
  );
  const context = JSON.stringify([
    toolDataContext("compare_population"),
    toolDataContext("compare_weather"),
  ]);
  for (const forbidden of [
    "sessionToken",
    "access_token",
    "CapturedEmail",
    "AuditEvent",
    "payload",
  ])
    assert.ok(!context.includes(forbidden));
  assert.throws(() => toolDataContext("User" as never));
});
for (const language of ["fi", "sv", "en", "ru"] as const) {
  for (const topic of [
    "population-definition",
    "weather-definition",
  ] as const) {
    void test(`${language}: ${topic} retrieves reviewed context without SQL`, async () => {
      let calls = 0;
      const answer = await runBrainPlan(
        { topic, areas: [], year: "" },
        language,
        signal,
        async () => {
          calls++;
          throw Error("UNEXPECTED_SQL");
        },
      );
      assert.equal(calls, 0);
      assert.equal(answer.kind, "answer");
      if (answer.kind === "answer") {
        assert.equal(answer.result.sources.length, 1);
        assert.match(answer.result.markdown, /#source-1/);
      }
    });
  }
  void test(`${language}: combined answers preserve figures and cite context separately`, async () => {
    let calls = 0;
    const answer = await runBrainPlan(
      { topic: "population", areas: ["KU091"], year: "2025" },
      language,
      signal,
      async () => {
        calls++;
        return {
          markdown: "694392 [1](#source-1)",
          sources: [
            {
              url: "https://statfin.stat.fi/PxWeb/",
              period: "2025",
              version: "fixture",
            },
          ],
        };
      },
    );
    assert.equal(calls, 1);
    assert.equal(answer.kind, "answer");
    if (answer.kind === "answer") {
      assert.ok(answer.result.markdown.startsWith("694392"));
      assert.match(answer.result.markdown, /#source-2/);
      assert.equal(answer.result.sources.length, 2);
    }
  });
}
void test("rejects invented citations, unknown tools and expired knowledge", async () => {
  assert.throws(() =>
    validateEvidence({ markdown: "invented [5](#source-5)", sources: [] }),
  );
  assert.throws(
    () => retrieveKnowledge("weather-definition", "en", new Date("2027-02-01")),
    /REVIEW_DUE/,
  );
  await assert.rejects(
    runBrainPlan(
      { topic: "sql", areas: [], year: "DROP TABLE User" },
      "en",
      signal,
      async () => {
        throw Error("UNEXPECTED_SQL");
      },
    ),
  );
  await assert.rejects(
    runBrainPlan(
      { topic: "population-definition", areas: ["KU091"], year: "2025" },
      "en",
      signal,
      async () => {
        throw Error();
      },
    ),
  );
});
void test("cancellation prevents calls and there are no retries after tool failure", async () => {
  const cancelled = new AbortController();
  cancelled.abort();
  let calls = 0;
  const read = async () => {
    calls++;
    throw Error("FAILED");
  };
  const plan = { topic: "population", areas: ["KU091"], year: "2025" };
  await assert.rejects(runBrainPlan(plan, "en", cancelled.signal, read));
  assert.equal(calls, 0);
  await assert.rejects(runBrainPlan(plan, "en", signal, read));
  assert.equal(calls, 1);
});
void test("missing figures are preserved, not replaced by generic context", async () => {
  const missing = { markdown: "Unavailable", sources: [] };
  const result = await runBrainPlan(
    { topic: "population", areas: ["KU091"], year: "2025" },
    "en",
    signal,
    async () => missing,
  );
  assert.equal(result.kind, "answer");
  if (result.kind === "answer") assert.deepEqual(result.result, missing);
  const clarify = await runBrainPlan(
    { topic: "clarify" },
    "en",
    signal,
    async () => {
      throw Error();
    },
  );
  assert.equal(clarify.kind, "clarify");
});
