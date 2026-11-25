import assert from "node:assert/strict";
import test from "node:test";
import { providerResponseSafetyBytes } from "../../src/lib/brain/model-provider";
import {
  checkedModelFailureDiagnostic, runStructuredModelPipeline, type ModelFailureDiagnostic,
} from "../../src/lib/brain/model-diagnostics";
const SECRET = "SYNTHETIC_SECRET_NEVER_LOG_THIS";
const schema = { type: "object", additionalProperties: false, required: ["matches"],
  properties: { matches: { type: "array", maxItems: 4, items: { type: "string" } } } };
const valid: ModelFailureDiagnostic = { provider: "openai", phase: "fetch", failure: "network", httpStatus: null, finishReason: null, refusal: false };
const envelope = (content: unknown = '{"matches":[]}', finish: unknown = "stop", refusal?: unknown) => ({
  choices: [{ finish_reason: finish, message: { content, ...(refusal === undefined ? {} : { refusal }) } }],
});
const response = (value: unknown, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { Authorization: SECRET, "x-provider-error": SECRET },
});
function safeDiagnostic(diagnostic: ModelFailureDiagnostic) {
  assert.deepEqual(Object.keys(diagnostic).sort(), ["provider", "phase", "failure", "httpStatus", "finishReason", "refusal"].sort());
  assert.equal(JSON.stringify(diagnostic).includes(SECRET), false);
  assert.deepEqual(checkedModelFailureDiagnostic(diagnostic), diagnostic);
}
void test("diagnostic checker copies and freezes the closed primitive projection", () => {
  const result = checkedModelFailureDiagnostic(valid);
  assert.deepEqual(result, valid); assert.notEqual(result, valid); assert.equal(Object.isFrozen(result), true);
});
for (const [field, value] of [
  ["provider", SECRET], ["phase", SECRET], ["failure", SECRET], ["httpStatus", 0],
  ["httpStatus", 600], ["httpStatus", 200.5], ["httpStatus", "401"], ["httpStatus", NaN],
  ["finishReason", SECRET], ["refusal", 1], ["refusal", SECRET], ["extra", SECRET],
] as const) void test(`checker rejects invalid/extra ${field}`, () => {
  assert.equal(checkedModelFailureDiagnostic({ ...valid, [field]: value }), undefined);
});
void test("checker rejects inherited, symbol, missing and accessor fields without evaluating accessors", () => {
  assert.equal(checkedModelFailureDiagnostic(Object.assign(Object.create({ secret: SECRET }), valid)), undefined);
  assert.equal(checkedModelFailureDiagnostic({ ...valid, [Symbol("secret")]: SECRET }), undefined);
  const missing = { ...valid } as Partial<ModelFailureDiagnostic>; delete missing.refusal;
  assert.equal(checkedModelFailureDiagnostic(missing), undefined);
  let getterCalls = 0;
  const accessor = { ...valid };
  Object.defineProperty(accessor, "failure", { enumerable: true, get() { getterCalls++; throw Error(SECRET); } });
  assert.equal(checkedModelFailureDiagnostic(accessor), undefined); assert.equal(getterCalls, 0);
  assert.equal(checkedModelFailureDiagnostic(new Proxy({}, { getPrototypeOf() { throw Error(SECRET); } })), undefined);
});
void test("successful parse/validation reserves then fetches exactly once and emits no failure", async () => {
  const order: string[] = [], diagnostics: unknown[] = [];
  const result = await runStructuredModelPipeline({ provider: "openai", schema, signal: new AbortController().signal,
    reserve: async () => { order.push("reserve"); }, dispatch: async () => { order.push("fetch"); return response(envelope()); },
    measureProvider: async work => { order.push("measure"); return work(); },
    onFailure: (error, diagnostic) => diagnostics.push([error, diagnostic]),
  });
  assert.deepEqual(result, { matches: [] }); assert.deepEqual(order, ["reserve", "measure", "fetch"]); assert.deepEqual(diagnostics, []);
});
for (const status of [301, 400, 401, 429, 500]) void test(`hostile HTTP${status} body/headers are never included in diagnostics`, async () => {
  const events: ModelFailureDiagnostic[] = []; let fetches = 0, observedError: unknown;
  const promise = runStructuredModelPipeline({ provider: "openai", schema, signal: new AbortController().signal,
    dispatch: async () => { fetches++; return response({ error: { message: SECRET, code: SECRET }, prompt: SECRET }, status); },
    onFailure: (error, diagnostic) => { observedError = error; events.push(diagnostic); },
  });
  await assert.rejects(promise, error => { assert.equal(error, observedError); return error instanceof Error && error.message === "PROVIDER"; });
  assert.equal(fetches, 1); assert.equal(events.length, 1); safeDiagnostic(events[0]);
  assert.deepEqual(events[0], { provider: "openai", phase: "body", failure: "http", httpStatus: status, finishReason: null, refusal: false });
});
for (const fixture of [
  { name: "provider-json", body: SECRET, phase: "body", failure: "provider-json", code: "SyntaxError" },
  { name: "length", raw: envelope('{"matches":[]}', "length"), phase: "completion", failure: "incomplete", code: "INCOMPLETE_OUTPUT", finishReason: "length" },
  { name: "content-filter", raw: envelope("", "content_filter"), phase: "completion", failure: "incomplete", code: "INCOMPLETE_OUTPUT", finishReason: "content_filter" },
  { name: "unknown-finish", raw: envelope("", SECRET), phase: "completion", failure: "incomplete", code: "INCOMPLETE_OUTPUT" },
  { name: "refusal", raw: envelope("", "stop", SECRET), phase: "completion", failure: "refusal", code: "INCOMPLETE_OUTPUT", finishReason: "stop", refusal: true },
  { name: "content-contract", raw: envelope(null), phase: "completion", failure: "content", code: "PROVIDER", finishReason: "stop" },
  { name: "model-json", raw: envelope(SECRET), phase: "model-json", failure: "model-json", code: "SyntaxError", finishReason: "stop" },
  { name: "schema", raw: envelope('{"matches":null}'), phase: "schema", failure: "schema", code: "MODEL_SCHEMA_INVALID", finishReason: "stop" },
] as const) void test(`real bounded parser and validator classify ${fixture.name} without leaking provider data`, async () => {
  const events: ModelFailureDiagnostic[] = []; let observedError: unknown, fetches = 0;
  const promise = runStructuredModelPipeline({ provider: "openai", schema, signal: new AbortController().signal,
    dispatch: async () => { fetches++; return "body" in fixture ? new Response(fixture.body) : response(fixture.raw); },
    onFailure: (error, diagnostic) => { observedError = error; events.push(diagnostic); },
  });
  await assert.rejects(promise, error => {
    assert.equal(error, observedError);
    return fixture.code === "SyntaxError" ? error instanceof SyntaxError : error instanceof Error && error.message === fixture.code;
  });
  assert.equal(fetches, 1); assert.equal(events.length, 1); safeDiagnostic(events[0]);
  assert.equal(events[0].phase, fixture.phase); assert.equal(events[0].failure, fixture.failure);
  assert.equal(events[0].finishReason, "finishReason" in fixture ? fixture.finishReason : null);
  assert.equal(events[0].refusal, "refusal" in fixture && fixture.refusal);
});
void test("long complete outputs are never truncated; only the 4 MiB memory guard yields OUTPUT_LIMIT", async () => {
  const long = '{"matches":[]' + " ".repeat(100000) + "}";
  assert.deepEqual(await runStructuredModelPipeline({ provider: "openai", schema, signal: new AbortController().signal,
    dispatch: async () => response(envelope(long)) }), { matches: [] });
  const events: ModelFailureDiagnostic[] = [];
  await assert.rejects(runStructuredModelPipeline({ provider: "openai", schema, signal: new AbortController().signal,
    dispatch: async () => new Response("x".repeat(providerResponseSafetyBytes + 1)), onFailure: (_error, diagnostic) => events.push(diagnostic),
  }), /OUTPUT_LIMIT/);
  safeDiagnostic(events[0]); assert.equal(events[0].failure, "body");
});
void test("reservation failure preserves the exact Error and performs zero dispatches", async () => {
  const original = Error(SECRET), events: ModelFailureDiagnostic[] = []; let fetches = 0;
  await assert.rejects(runStructuredModelPipeline({ provider: "openai", schema, signal: new AbortController().signal,
    reserve: async () => { throw original; }, dispatch: async () => { fetches++; return response(envelope()); },
    onFailure: (error, diagnostic) => { assert.equal(error, original); events.push(diagnostic); },
  }), error => error === original);
  assert.equal(fetches, 0); safeDiagnostic(events[0]); assert.equal(events[0].phase, "reservation"); assert.equal(events[0].failure, "reservation");
});
void test("network error is preserved by identity and throwing observer cannot affect it", async () => {
  const original = new TypeError(SECRET); let fetches = 0, observerCalls = 0;
  await assert.rejects(runStructuredModelPipeline({ provider: "openai", schema, signal: new AbortController().signal,
    dispatch: async () => { fetches++; throw original; },
    onFailure: (error, diagnostic) => { observerCalls++; assert.equal(error, original); safeDiagnostic(diagnostic); assert.equal(diagnostic.failure, "network"); throw Error(SECRET); },
  }), error => error === original);
  assert.equal(fetches, 1); assert.equal(observerCalls, 1);
});
void test("abort during reservation preserves the original reason and prevents dispatch", async () => {
  const controller = new AbortController(), reason = Error(SECRET), events: ModelFailureDiagnostic[] = []; let fetches = 0;
  await assert.rejects(runStructuredModelPipeline({ provider: "openai", schema, signal: controller.signal,
    reserve: async () => { controller.abort(reason); }, dispatch: async () => { fetches++; return response(envelope()); },
    onFailure: (_error, diagnostic) => events.push(diagnostic),
  }), error => error === reason);
  assert.equal(fetches, 0); safeDiagnostic(events[0]); assert.equal(events[0].failure, "abort");
});
void test("body stream failure preserves its original error identity", async () => {
  const original = Error(SECRET), events: ModelFailureDiagnostic[] = [];
  await assert.rejects(runStructuredModelPipeline({ provider: "openai", schema, signal: new AbortController().signal,
    dispatch: async () => new Response(new ReadableStream({ start(controller) { controller.error(original); } })),
    onFailure: (error, diagnostic) => { assert.equal(error, original); events.push(diagnostic); },
  }), error => error === original);
  safeDiagnostic(events[0]); assert.equal(events[0].failure, "body");
});
void test("Cloudflare and Ollama chat output is refused instead of silently accepted", async () => {
  for (const provider of ["cloudflare", "ollama"] as const) {
    const raw = provider === "ollama" ? { done: true, done_reason: "stop", message: { content: '{"unvalidated":true}' } } : envelope('{"unvalidated":true}');
    await assert.rejects(runStructuredModelPipeline({ provider: provider as "openai", schema, signal: new AbortController().signal,
      dispatch: async () => response(raw),
    }), /PROVIDER_CONFIG/);
  }
});
