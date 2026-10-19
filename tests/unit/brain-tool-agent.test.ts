import test from "node:test";
import assert from "node:assert/strict";
import {
  runToolAgent,
  validateDecision,
  type AgentDecision,
} from "../../src/lib/brain/tool-agent";
import { routingHistory } from "../../src/lib/brain/conversation-context";
const signal = AbortSignal.timeout(20000);
const call = { topic: "population", areas: ["KU179"], year: "2025" };
const tools = (calls = [call]): AgentDecision => ({ action: "tools", calls });
const answer: AgentDecision = { action: "answer", calls: [] };
const read = async () => ({
  markdown: "149895 residents [1](#source-1)",
  sources: [
    {
      url: "https://statfin.stat.fi/PxWeb/",
      period: "2025",
      version: "fixture",
    },
  ],
});
void test("agent requires evidence then explicit review and combines bounded tools with valid citation offsets", async () => {
  const decisions = [
    tools([call, { topic: "weather", areas: ["KU179"], year: "2025" }]),
    answer,
  ];
  let reads = 0;
  const result = await runToolAgent(
    "en",
    signal,
    async () => decisions.shift(),
    async () => {
      reads++;
      return read();
    },
  );
  assert.equal(result.kind, "answer");
  assert.equal(reads, 2);
  if (result.kind === "answer") {
    assert.equal(result.calls.length, 2);
    assert.equal(result.result.sources.length, 4);
    assert.match(result.result.markdown, /#source-3/);
  }
});
void test("agent permits one correction and returns corrected evidence only", async () => {
  const decisions = [tools(), tools([{ ...call, areas: ["KU837"] }]), answer];
  let reads = 0;
  const result = await runToolAgent(
    "en",
    signal,
    async () => decisions.shift(),
    async () => {
      reads++;
      return read();
    },
  );
  assert.equal(reads, 2);
  assert.equal(result.kind, "answer");
  if (result.kind === "answer")
    assert.deepEqual(result.calls[0].areas, ["KU837"]);
});
void test("repeated tools, empty completion, invalid SQL calls and extra correction stop safely", async () => {
  for (const decisions of [
    [answer],
    [tools(), tools()],
    [{ action: "tools", calls: [{ ...call, sql: "DROP TABLE x" }] }],
    [
      tools(),
      tools([{ ...call, year: "2024" }]),
      tools([{ ...call, year: "2023" }]),
    ],
  ]) {
    let modelCalls = 0,
      reads = 0;
    const result = await runToolAgent(
      "en",
      signal,
      async () => {
        modelCalls++;
        return decisions.shift();
      },
      async () => {
        reads++;
        return read();
      },
    );
    assert.equal(result.kind, "insufficient");
    assert.ok(modelCalls <= 3);
    assert.ok(reads <= 2);
  }
  assert.throws(() =>
    validateDecision({ action: "tools", calls: [call, call, call] }),
  );
});
void test("unsupported and clarification do not read; cancellation cannot start work", async () => {
  for (const action of ["unsupported", "clarify"]) {
    const result = await runToolAgent(
      "en",
      signal,
      async () => ({ action, calls: [] }),
      async () => {
        throw Error("UNEXPECTED_READ");
      },
    );
    assert.equal(result.kind, action);
  }
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(
    runToolAgent(
      "en",
      abort.signal,
      async () => {
        throw Error("UNEXPECTED_MODEL");
      },
      read,
    ),
  );
});
void test("missing data remains missing and can be honestly reported without invented sources", async () => {
  const decisions = [tools(), answer];
  const result = await runToolAgent(
    "en",
    signal,
    async () => decisions.shift(),
    async () => ({
      markdown: "No published figures are available for this selection.",
      sources: [],
    }),
  );
  assert.equal(result.kind, "answer");
  if (result.kind === "answer") {
    assert.deepEqual(result.result.sources, []);
    assert.match(result.result.markdown, /No published figures/);
  }
});
void test("routing history preserves the displayed selection without repeated definitions or source dates", () => {
  const messages = routingHistory([
    { role: "user", content: "And the year before?" },
    {
      role: "assistant",
      content:
        "## Year-end population · 2025\n### Tampere\n123 residents.\n## How to read these figures\nLong irrelevant definition and source retrieved in 2026.",
    },
  ]);
  assert.equal(messages[0].content, "And the year before?");
  assert.deepEqual(JSON.parse(messages[1].content), {
    previousDataSelection: {
      topic: "population",
      areas: ["KU837"],
      year: "2025",
    },
  });
});
void test("echoed completion selections must match evidence; changed selections require another read", async () => {
  for (const changed of [false, true]) {
    const selected = changed ? { ...call, year: "2024" } : call;
    const decisions: AgentDecision[] = [
      tools(),
      { action: "answer", calls: [selected] },
      answer,
    ];
    let reads = 0;
    const result = await runToolAgent(
      "en",
      signal,
      async () => decisions.shift(),
      async () => {
        reads++;
        return read();
      },
    );
    assert.equal(result.kind, "answer");
    assert.equal(reads, changed ? 2 : 1);
    if (result.kind === "answer")
      assert.equal(result.calls[0].year, changed ? "2024" : "2025");
  }
});

void test("municipality overview normalizes to the same validated population contract", async () => {
  const { validateDecision } = await import("../../src/lib/brain/tool-agent");
  assert.deepEqual(
    validateDecision({
      action: "tools",
      calls: [{ topic: "overview", areas: ["KU564"], year: "latest" }],
    }).calls,
    [{ topic: "population", areas: ["KU564"], year: "latest" }],
  );
  assert.throws(() =>
    validateDecision({
      action: "tools",
      calls: [{ topic: "overview", areas: ["not-a-place"], year: "latest" }],
    }),
  );
  assert.throws(() =>
    validateDecision({
      action: "tools",
      calls: [
        {
          topic: "overview",
          areas: ["KU564"],
          year: "latest",
          sql: "SELECT 1",
        },
      ],
    }),
  );
});
