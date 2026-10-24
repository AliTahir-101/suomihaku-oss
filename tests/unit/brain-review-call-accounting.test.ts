import test from "node:test";
import assert from "node:assert/strict";
import { reviewCallAccounting } from "../../scripts/brain-review-call-accounting";
void test("Jev does not consume the existing chat/query allowance", () => {
  const counter = reviewCallAccounting(),
    signal = new AbortController().signal;
  for (let i = 0; i < 100; i++) counter.attempt("decision", signal);
  for (let i = 0; i < 12; i++)
    counter.attempt(i === 0 ? "query" : "chat", signal);
  assert.deepEqual(counter.snapshot(), {
    calls: 112,
    countedCalls: 12,
    decisionCalls: 100,
  });
  assert.throws(
    () => counter.attempt("chat", signal),
    /REVIEW_TURN_CALL_LIMIT/,
  );
  counter.attempt("decision", signal);
  assert.deepEqual(counter.snapshot(), {
    calls: 114,
    countedCalls: 13,
    decisionCalls: 101,
  });
});
void test("separate accounting does not remove cancellation or validate invalid limits", () => {
  const counter = reviewCallAccounting(),
    controller = new AbortController();
  controller.abort();
  for (const kind of ["chat", "query", "decision"] as const)
    assert.throws(() => counter.attempt(kind, controller.signal));
  assert.deepEqual(counter.snapshot(), {
    calls: 0,
    countedCalls: 0,
    decisionCalls: 0,
  });
  for (const limit of [0, -1, NaN, 1.5])
    assert.throws(() => reviewCallAccounting(limit));
});
