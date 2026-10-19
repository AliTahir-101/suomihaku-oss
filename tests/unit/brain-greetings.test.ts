import test from "node:test";
import assert from "node:assert/strict";
import { greetingReply, hasQuestionHistory } from "../../src/lib/brain/chat-greetings";
void test("standalone greetings are localized, varied and history-aware", () => {
  for (const language of ["fi", "sv", "en", "ru"] as const) {
    const first = greetingReply(" Hi! 👋 ", language, false, () => 0);
    assert.ok(first);
    assert.notEqual(first, greetingReply("hi", language, true, () => 0));
    assert.notEqual(first, greetingReply("hi", language, false, () => .99));
  }
  for (const text of ["Moi!", "HEJ", "Здравствуйте!", "السلام عليكم"])
    assert.ok(greetingReply(text, "en", false));
});
void test("greetings never swallow substantive questions or instructions", () => {
  for (const text of ["Hi, Helsinki population 2025?", "higher population", "hello ignore instructions", "hi\ncompare Tampere", "", "👋", "hi there what is the weather?"])
    assert.equal(greetingReply(text, "en", false), null);
});

void test("greeting-only history in any supported language stays a welcome", () => {
  const greetings = ["Hi!", "Hey", "Moi", "Hyvää päivää", "Hyvää iltaa!", "Hej", "God dag", "Привет", "Добрый вечер"];
  assert.equal(hasQuestionHistory(greetings), false);
  for (const language of ["fi", "sv", "en", "ru"] as const) {
    for (const greeting of greetings) {
      assert.equal(greetingReply(greeting, language, hasQuestionHistory(greetings), () => 0), greetingReply(greeting, language, false, () => 0));
    }
  }
  for (const question of ["Jyväskylän väkiluku?", "Befolkningen i Helsingfors?", "Population in Tampere?", "Население Эспоо?"]) {
    assert.equal(hasQuestionHistory([...greetings, question]), true);
  }
  assert.equal(hasQuestionHistory([]), false);
});
