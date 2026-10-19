import test from "node:test";
import assert from "node:assert/strict";
import {
  runBoundedLoop,
  checkedLoopAction,
} from "../../src/lib/brain/bounded-loop";
const signal = () => AbortSignal.timeout(5000);
const action = (task: string, kind = "web") => ({
  action: kind,
  task,
  gaps: [],
});
void test("research refines thin evidence and combines tools without requiring a city", async () => {
  const actions = [
    action("moving Finland registration"),
    action("population Helsinki", "database"),
    action("register address Finland"),
    action("", "finish"),
  ];
  let decisions = 0;
  const result = await runBoundedLoop(
    [
      {
        role: "user",
        content: "I moved to Finland. Registration and Helsinki population?",
      },
    ],
    "en",
    signal(),
    {
      decide: async (input) => {
        assert.ok(!input.includes("KU837"));
        return actions[decisions++];
      },
      execute: async (a) => ({
        tool: a.action as "web" | "database",
        task: a.task,
        status: decisions === 1 ? "empty" : "evidence",
        evidence: "Fixture only",
      }),
    },
  );
  assert.equal(decisions, 4);
  assert.equal(result.observations.length, 3);
  assert.equal(result.stop, "finished");
});
void test("repeated calls and endless refinements are bounded", async () => {
  for (const repeated of [true, false]) {
    let calls = 0,
      decisions = 0;
    const result = await runBoundedLoop(
      [{ role: "user", content: "help" }],
      "en",
      signal(),
      {
        decide: async () =>
          action(repeated ? "same query" : `query variant ${++decisions}`),
        execute: async (a) => {
          calls++;
          return { tool: "web", task: a.task, status: "empty", evidence: "" };
        },
      },
    );
    assert.equal(calls, repeated ? 1 : 3);
    assert.equal(result.stop, "limit");
  }
});
void test("invalid tools never execute and cancellation propagates", async () => {
  assert.throws(() =>
    checkedLoopAction({ action: "sql", task: "DROP TABLE", gaps: [] }),
  );
  assert.throws(() =>
    checkedLoopAction({ ...action("query"), url: "https://evil.example" }),
  );
  let calls = 0;
  const r = await runBoundedLoop([], "fi", signal(), {
    decide: async () => ({ action: "shell" }),
    execute: async () => {
      calls++;
      throw Error();
    },
  });
  assert.equal(r.stop, "invalid");
  assert.equal(calls, 0);
  const c = new AbortController();
  c.abort();
  await assert.rejects(
    runBoundedLoop([], "ru", c.signal, {
      decide: async () => action("query"),
      execute: async () => {
        throw Error();
      },
    }),
  );
});
void test("tool failures are distinct from empty evidence and do not leak errors", async () => {
  let n = 0;
  const r = await runBoundedLoop([], "sv", signal(), {
    decide: async () =>
      ++n === 1 ? action("register address") : action("", "finish"),
    execute: async () => {
      throw Error("secret credential");
    },
  });
  assert.equal(r.observations[0].status, "unavailable");
  assert.ok(!JSON.stringify(r).includes("secret credential"));
});

void test("invented years get correction without a database read", async () => {
  let decisions = 0,
    reads = 0;
  const r = await runBoundedLoop(
    [{ role: "user", content: "Population of Helsinki?" }],
    "en",
    signal(),
    {
      decide: async (input) => {
        decisions++;
        if (decisions === 1)
          return action("Helsinki population 2024", "database");
        if (decisions === 2) assert.match(input, /invented a year/);
        return decisions === 2
          ? action("Helsinki latest population", "database")
          : action("", "finish");
      },
      execute: async (a) => {
        reads++;
        return {
          tool: "database",
          task: a.task,
          status: "evidence",
          evidence: "Fixture",
        };
      },
    },
  );
  assert.equal(reads, 1);
  assert.equal(r.stop, "finished");
});
