import {
  refersToCurrentPlace,
  explicitQuestionConstraints,
} from "../../src/lib/brain/conversation-context";
import { combineEvidence } from "../../src/lib/brain/tool-agent";
import test from "node:test";
import assert from "node:assert/strict";
import { readChatMemory } from "../../src/lib/brain/chat-memory";
import { chatInput } from "../../src/lib/brain/chat-contract";
import {
  compactChatTurns,
  readDeviceChats,
} from "../../src/lib/brain/device-chats";
const memory = {
  version: 1,
  summary: "Discussed mother-tongue counts; now Tampere in 2024.",
  selections: [
    { topic: "languages", areas: ["KU837"], year: "2024", detail: "ur" },
  ],
};
void test("memory round-trips through opt-in saved chat and request validation without changing exact selections", () => {
  const now = Date.now();
  const chats = readDeviceChats(
    JSON.stringify([
      {
        id: "one",
        updatedAt: now,
        turns: [
          {
            question: "And there?",
            result: { markdown: "Answer", sources: [], memory },
          },
        ],
      },
    ]),
    now,
  );
  assert.deepEqual(chats[0].turns[0].result.memory, memory);
  assert.deepEqual(
    chatInput({
      language: "fi",
      messages: [{ role: "user", content: "Entä englanti?" }],
      memory,
    }).memory,
    memory,
  );
  assert.deepEqual(
    readDeviceChats(JSON.stringify(chats), now + 31 * 86400000),
    [],
  );
  assert.equal(readChatMemory(undefined), undefined);
});
void test("memory is bounded and cannot add SQL, private topics or permissions", () => {
  for (const bad of [
    { ...memory, summary: "x".repeat(1201) },
    { ...memory, admin: true },
    { ...memory, selections: [{ topic: "User", areas: [], year: "2025" }] },
    {
      ...memory,
      selections: [{ ...memory.selections[0], sql: "SELECT * FROM User" }],
    },
    { ...memory, selections: Array(3).fill(memory.selections[0]) },
  ])
    assert.throws(() => readChatMemory(bad));
});

void test("a thread retains one evolving memory record after trimming and greetings", () => {
  const valid = readChatMemory(memory)!;
  const initial = {
    question: "question",
    result: { markdown: "answer", sources: [], memory: valid },
  };
  const turns = compactChatTurns([
    initial,
    ...Array.from({ length: 11 }, () => ({
      question: "hi",
      result: { markdown: "Moi", sources: [] },
    })),
  ]);
  assert.equal(turns.length, 10);
  assert.equal(turns.filter((t) => t.result.memory).length, 1);
  assert.deepEqual(turns.at(-1)?.result.memory, valid);
});

void test("relative-place references retain current selection while an explicit named city takes precedence", () => {
  for (const q of [
    "Show age groups there.",
    "Näytä ikäryhmät siellä.",
    "Visa åldersgrupperna där.",
    "Покажи возрастные группы там.",
  ])
    assert.equal(refersToCurrentPlace(q), true);
  assert.equal(
    refersToCurrentPlace("Show age groups there in Helsinki."),
    false,
  );
  assert.equal(refersToCurrentPlace("Tell me about Oulu."), false);
});
void test("combined tool memory keeps each dataset period rather than copying the first source year", () => {
  const r = combineEvidence([
    {
      call: { topic: "population", areas: ["KU091"], year: "latest" },
      result: {
        markdown: "Population",
        sources: [
          { url: "https://statfin.stat.fi/", period: "2025", version: "a" },
        ],
      },
    },
    {
      call: {
        topic: "employment",
        areas: ["KU091"],
        year: "latest",
        detail: "",
      },
      result: {
        markdown: "Employment",
        sources: [
          { url: "https://statfin.stat.fi/", period: "2024", version: "b" },
        ],
      },
    },
  ]);
  assert.deepEqual(
    r.memory?.selections.map((s) => s.year),
    ["2025", "2024"],
  );
});

void test("explicit year and additive comparison constraints preserve user choices without forcing ambiguous periods", () => {
  assert.equal(explicitQuestionConstraints("Population in 2025").year, "2025");
  assert.equal(
    explicitQuestionConstraints("Compare 2024 with 2025").year,
    undefined,
  );
  assert.equal(
    explicitQuestionConstraints("latest population compared with 2024").year,
    undefined,
  );
  for (const q of [
    "Add Helsinki for comparison.",
    "Lisää Helsinki vertailuun.",
    "Lägg till Helsingfors i jämförelsen.",
    "Добавь Хельсинки для сравнения.",
  ])
    assert.deepEqual(
      explicitQuestionConstraints(q, ["KU853"]).comparisonAreas,
      ["KU853", "KU091"],
    );
  assert.equal(
    explicitQuestionConstraints("Do not add Helsinki", ["KU853"])
      .comparisonAreas,
    undefined,
  );
});

void test("comparison intent survives a prior failed answer with no validated selection", () => {
  for (const q of [
    "Put Helsinki next to it for comparison.",
    "Lisää Helsinki vertailuun.",
    "Lägg till Helsingfors i jämförelsen.",
    "Добавь Хельсинки для сравнения.",
  ])
    assert.equal(explicitQuestionConstraints(q).comparisonRequested, true);
  assert.equal(
    explicitQuestionConstraints("Instead use Helsinki").comparisonRequested,
    false,
  );
});
