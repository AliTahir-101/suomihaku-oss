import test from "node:test";
import assert from "node:assert/strict";
import { checkedChatPlan } from "../../src/lib/brain/place-mentions";
import type { ChatMessage } from "../../src/lib/brain/chat-contract";
const history: ChatMessage[] = [
  { role: "user", content: "Jyväskylä population in 2025" },
  { role: "assistant", content: "Jyväskylä · 2025" },
  { role: "user", content: "And Tampere?" },
  {
    role: "assistant",
    content:
      "## Year-end population · 2025\n### Tampere\nPublished population.",
  },
];
void test("year-only follow-ups retain the current municipality in all four languages", () => {
  for (const content of [
    "And in 2024?",
    "Entä vuonna 2024?",
    "Och år 2024?",
    "А в 2024 году?",
    "2024",
  ]) {
    assert.deepEqual(
      checkedChatPlan(
        { topic: "population", areas: ["KU179", "KU837"], year: "2024" },
        [...history, { role: "user", content }],
      ),
      { topic: "population", areas: ["KU837"], year: "2024" },
    );
  }
});
void test("year-only guard preserves current comparisons, and cannot turn an unsupported plan into a data read", () => {
  const current: ChatMessage[] = [
    ...history.slice(0, -1),
    { role: "assistant", content: "### Helsinki\n### Tampere" },
    { role: "user", content: "2024" },
  ];
  assert.deepEqual(
    checkedChatPlan(
      { topic: "population", areas: ["KU179"], year: "2024" },
      current,
    ),
    { topic: "population", areas: ["KU091", "KU837"], year: "2024" },
  );
  assert.deepEqual(
    checkedChatPlan({ topic: "unsupported", areas: [], year: "" }, current),
    { topic: "unsupported" },
  );
  assert.deepEqual(
    checkedChatPlan(
      { topic: "population", areas: ["KU091", "KU837"], year: "2024" },
      [
        ...history,
        { role: "user", content: "Compare Helsinki and Tampere in 2024" },
      ],
    ),
    { topic: "population", areas: ["KU091", "KU837"], year: "2024" },
  );
});
void test("latest intent survives dated answers, while explicit and relative years take priority", () => {
  for (const question of [
    "latest population of Jyväskylä",
    "Jyväskylän uusin väkiluku",
    "senaste folkmängden i Jyväskylä",
    "последние данные о населении Ювяскюля",
  ]) {
    const messages: ChatMessage[] = [
      { role: "user", content: question },
      { role: "assistant", content: "Jyväskylä population · 2025" },
    ];
    assert.deepEqual(
      checkedChatPlan({ topic: "population", areas: ["KU837"], year: "2025" }, [
        ...messages,
        { role: "user", content: "And Tampere?" },
      ]),
      { topic: "population", areas: ["KU837"], year: "latest" },
    );
    for (const content of ["And in 2024?", "And the previous year?"]) {
      const plan = checkedChatPlan(
        { topic: "population", areas: ["KU179"], year: "2024" },
        [...messages, { role: "user", content }],
      );
      assert.equal("year" in plan && plan.year, "2024");
    }
  }
});
void test("a factual municipality population request cannot degrade to a definition or clarification", () => {
  for (const content of [
    "what can you tell me about jyvaskyla population",
    "Kerro Jyväskylän väkiluvusta",
    "Vad kan du berätta om befolkningen i Jyväskylä?",
    "Расскажи о населении Ювяскюля",
  ]) {
    for (const topic of ["population-definition", "clarify"]) {
      assert.deepEqual(
        checkedChatPlan({ topic, areas: [], year: "" }, [
          { role: "user", content: "What does population mean?" },
          { role: "assistant", content: "Population is registered residents." },
          { role: "user", content },
        ]),
        { topic: "population", areas: ["KU179"], year: "latest" },
      );
    }
  }
});
void test("definition repair cannot reinterpret definitions, subgroups or unknown areas", () => {
  for (const content of [
    "What does population mean in Jyväskylä?",
    "Tell me about Jyväskylä population by language",
    "what can you tell me about Atlantis population",
    "Tell me about Jyväskylä population in 1900",
  ]) {
    assert.equal(
      checkedChatPlan({ topic: "population-definition", areas: [], year: "" }, [
        { role: "user", content },
      ]).topic,
      "population-definition",
    );
  }
});
void test("place overview follow-ups recover population from user intent despite erroneous assistant definitions", () => {
  const cases = [
    [
      "what can you tell me about jyvaskyla population",
      "what can you tell me about jyvaskyla",
    ],
    ["Kerro Jyväskylän väkiluvusta", "Kerro Jyväskylä"],
    [
      "Vad kan du berätta om befolkningen i Jyväskylä?",
      "Vad kan du berätta om Jyväskylä?",
    ],
    ["Расскажи о населении Ювяскюля", "Расскажи о Ювяскюля"],
  ];
  for (const [first, followup] of cases) {
    const messages: ChatMessage[] = [
      { role: "user", content: first },
      {
        role: "assistant",
        content:
          "How to read these figures: population is registered residents.",
      },
      { role: "user", content: followup },
    ];
    for (const topic of ["clarify", "population-definition"]) {
      assert.deepEqual(
        checkedChatPlan({ topic, areas: [], year: "" }, messages),
        { topic: "population", areas: ["KU179"], year: "latest" },
      );
    }
  }
});
void test("a fresh overview or intervening topic cannot inherit population from assistant text", () => {
  for (const messages of [
    [
      {
        role: "user" as const,
        content: "what can you tell me about jyvaskyla",
      },
    ],
    [
      { role: "user" as const, content: "Tell me about Jyväskylä population" },
      { role: "assistant" as const, content: "Population definition" },
      { role: "user" as const, content: "What does frost mean?" },
      { role: "assistant" as const, content: "Population definition" },
      { role: "user" as const, content: "Tell me about Jyväskylä" },
    ],
  ])
    assert.deepEqual(
      checkedChatPlan(
        { topic: "population-definition", areas: [], year: "" },
        messages,
      ),
      { topic: "clarify" },
    );
});
