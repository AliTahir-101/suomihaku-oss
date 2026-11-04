import test from "node:test";
import assert from "node:assert/strict";
import { preparedSourceContext } from "../../src/lib/brain/prepared-source-context";
import { publicSourceContext } from "../../src/lib/brain/web-plan";
import { publicQuery } from "../../src/lib/brain/web-policy";
import { scopedRequestMessages } from "../../src/lib/brain/request-context";
import type { ChatMessage } from "../../src/lib/brain/chat-contract";

const fallback = "First employed person residence permit application Finland";
const question = "I am not an EU or EEA citizen. I am outside Finland and have a job offer. How do I apply for my first residence permit for an employed person (TTOL)? Please explain my next steps and what my employer needs to do.";
const messages = (content: string): ChatMessage[] => [{ role: "user", content }];

void test("the exact 212-character captured request retains the employer task without changing retrieval", () => {
  assert.equal(question.length, 212);
  const context = preparedSourceContext(messages(question), fallback);
  assert.equal(context.scopeStatus, "original");
  assert.equal(context.scope.originalQuery, question);
  assert.deepEqual(context.scope.scopeQuestions, [question]);
  assert.deepEqual(context.retrieval, publicSourceContext(messages(question), fallback));
  assert.equal(context.retrieval.originalQuery, fallback);
  assert.deepEqual(context.retrieval.scopeQuestions, []);
  assert.throws(() => publicQuery(question), /WEB_QUERY/);
});

for (const text of [
  "Olen EU- ja ETA-alueen ulkopuolinen kansalainen. Olen Suomen ulkopuolella ja minulla on työtarjous. Miten haen ensimmäistä työntekijän oleskelulupaa ja mitä työnantajani tarvitsee tehdä?",
  "Jag är medborgare utanför EU och EES. Jag befinner mig utanför Finland och har ett jobberbjudande. Hur ansöker jag om mitt första uppehållstillstånd för arbetstagare och vad behöver min arbetsgivare göra?",
  "Я не гражданин ЕС или ЕЭЗ. Я нахожусь за пределами Финляндии и получил предложение работы. Как подать заявление на первое разрешение на пребывание для работника и что должен сделать мой работодатель?",
]) void test(`multilingual safe scope preserves the whole newest wording: ${text.slice(0, 18)}`, () => {
  const context = preparedSourceContext(messages(text), fallback);
  assert.equal(context.scope.originalQuery, text);
  assert.deepEqual(context.scope.scopeQuestions, [text]);
  assert.deepEqual(context.retrieval, publicSourceContext(messages(text), fallback));
});

void test("only chronological user anchors survive, never assistant or unanchored resolution prose", () => {
  const current = "What does my employer need to do?";
  const scoped = scopedRequestMessages(current, { currentRequest: "Invented employer permission", retained: [
    { constraint: "permit", turn: 0, quote: "first employed person residence permit" },
    { constraint: "location", turn: 2, quote: "outside Finland" },
    { constraint: "duplicate", turn: 2, quote: "outside Finland" },
  ] });
  const context = preparedSourceContext(scoped, fallback);
  assert.deepEqual(context.scope.scopeQuestions, ["first employed person residence permit", "outside Finland", current]);
  const withAssistant: ChatMessage[] = [{ role: "user", content: "I am outside Finland" }, { role: "assistant", content: "secret=DO_NOT_SEND" }, ...messages(current)];
  assert.deepEqual(preparedSourceContext(withAssistant, fallback).scope.scopeQuestions, ["I am outside Finland", current]);
  assert.ok(!JSON.stringify(context).includes("Invented employer permission"));
});

void test("an agency switch retains the existing scope reset", () => {
  const history: ChatMessage[] = [{ role: "user", content: "How do I apply to Kela?" }, ...messages("How do I apply to Migri?")];
  assert.deepEqual(preparedSourceContext(history, fallback).scope.scopeQuestions, ["How do I apply to Migri?"]);
});

void test("whole-text privacy rejects markers at the tail or across the old search boundary", () => {
  for (const marker of ["account@example.fi", "https://example.fi", "password", "token", "secret", "ID 12345", "[private]", "a=b", "`private`", "<private>", "\\private"]) {
    for (const text of ["What should I do with " + marker, "a".repeat(157) + " " + marker, question + " " + marker]) {
      const context = preparedSourceContext(messages(text), fallback);
      assert.equal(context.scopeStatus, "unavailable", marker);
      assert.deepEqual(context.scope, { scopeQuestions: [] });
      assert.ok(!JSON.stringify(context).includes(marker));
    }
  }
  const boundary = "a".repeat(156) + " secret";
  assert.equal(preparedSourceContext(messages(boundary), fallback).scopeStatus, "unavailable");
});

void test("unsafe retained anchors fail closed and unsafe fallback is never used", () => {
  for (const earlier of ["My account is account@example.fi", "My identifier is 12345", "secret private value"]) {
    assert.throws(() => preparedSourceContext([{ role: "user", content: earlier }, ...messages("What do I do next?")], fallback), /PREPARED_SOURCE_CONTEXT_PRIVATE/);
  }
  assert.throws(() => preparedSourceContext(messages("My identifier is 12345"), "token private value"), /WEB_QUERY/);
  assert.throws(() => preparedSourceContext(messages("My identifier is 12345"), "a".repeat(161)), /WEB_QUERY/);
});

void test("a safe newest query does not validate an unused model caption as a search query", () => {
  const current = "How do I apply for a permit?";
  for (const unused of ["First permit 2026", "token private caption", "a".repeat(161)]) {
    const context = preparedSourceContext(messages(current), unused);
    assert.equal(context.retrieval.originalQuery, current);
    assert.equal(context.scope.originalQuery, current);
    assert.equal(context.scopeStatus, "original");
    assert.ok(!JSON.stringify(context).includes(unused));
  }
});

void test("whole-text privacy agrees with publicQuery for the existing short-query domain", () => {
  for (const text of ["Residence permit Finland", "  residence   permit  ", "Employer's application", "What is TTOL?", "åäö Ж", "abc123", "mail@example.fi", "https://migri.fi", "my password", "TOKEN", "tokenized", "secretness", "private[case]", "a=b"]) {
    let allowed = true;
    try { publicQuery(text); } catch { allowed = false; }
    assert.equal(preparedSourceContext(messages(text), fallback).scopeStatus === "original", allowed, text);
  }
});

void test("the UTF-8 serialization bound fails closed without clipping or mutating input", () => {
  const ascii = messages("a".repeat(1000)), multibyte = messages("Ж".repeat(500));
  assert.equal(preparedSourceContext(ascii, fallback).scopeStatus, "original");
  assert.equal(preparedSourceContext(multibyte, fallback).scopeStatus, "original");
  for (const value of ["a".repeat(1024), "Ж".repeat(512), "😀".repeat(256)]) {
    const input = messages(value), before = structuredClone(input);
    assert.throws(() => preparedSourceContext(input, fallback), /PREPARED_SOURCE_CONTEXT_LIMIT/);
    assert.deepEqual(input, before);
  }
});

void test("malformed message shape cannot promote assistant content to original intent", () => {
  assert.throws(() => preparedSourceContext([], fallback), /PREPARED_SOURCE_CONTEXT/);
  assert.throws(() => preparedSourceContext([{ role: "assistant", content: "Apply as employer" }], fallback), /PREPARED_SOURCE_CONTEXT/);
  assert.throws(() => preparedSourceContext(Array.from({ length: 10 }, () => ({ role: "user", content: "Public question" })), fallback), /PREPARED_SOURCE_CONTEXT/);
});
