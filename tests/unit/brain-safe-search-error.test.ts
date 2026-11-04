import assert from "node:assert/strict";
import test from "node:test";
import { logSafeSearchError, safeSearchErrorEvent, safeSearchErrorCodes } from "../../src/lib/brain/safe-search-error";
import { createJevSecurityObserver, securityInput, securityQuestions } from "../../src/lib/brain/security-observer";
import { JEV_MODEL } from "../../src/lib/brain/decision-provider";
import { createSearchProfile } from "../../src/lib/brain/search-profile";
import { requestErrorFrame } from "../../src/lib/brain/search-failure";
const SECRET = "PRIVATE_ACCOUNT_SECRET";
const ID = "6f81edb3-4608-4ea6-aea2-d0e9324f5b99";
const diagnostic = { provider: "openai", phase: "body", failure: "http", httpStatus: 401, finishReason: null, refusal: false } as const;
void test("closed known codes retain actionable categories, unknown uppercase messages do not", () => {
  for (const code of safeSearchErrorCodes) assert.equal(safeSearchErrorEvent(Error(code), ID).code, code);
  const hostile = Object.assign(Error(SECRET), { headers: { Authorization: SECRET }, body: SECRET, cause: { secret: SECRET }, toJSON() { throw Error("must not serialize exception"); } });
  const event = safeSearchErrorEvent(hostile, ID, diagnostic);
  assert.deepEqual(event, { event: "brain-search-failure", schema: 1, requestId: ID, code: "REQUEST_FAILED", diagnostic });
  assert.equal(JSON.stringify(event).includes(SECRET), false); assert.equal(Object.isFrozen(event), true);
});
void test("non-Error input cannot impersonate a known code or contribute fields", () => {
  const event = safeSearchErrorEvent({ message: "PROVIDER", raw: SECRET }, ID);
  assert.equal(event.code, "REQUEST_FAILED"); assert.equal(JSON.stringify(event).includes(SECRET), false);
  assert.deepEqual(Object.keys(event).sort(), ["event", "schema", "requestId", "code"].sort());
});
void test("error message accessors and hostile proxies are never evaluated/echoed", () => {
  let reads = 0;
  const error = Error(); Object.defineProperty(error, "message", { get() { reads++; throw Error(SECRET); } });
  assert.equal(safeSearchErrorEvent(error, ID).code, "REQUEST_FAILED"); assert.equal(reads, 0);
  const hostile = new Proxy({}, { getPrototypeOf() { throw Error(SECRET); } });
  assert.equal(safeSearchErrorEvent(hostile, ID).code, "REQUEST_FAILED");
});
for (const value of [SECRET, "x-request-id:" + SECRET, ID + "\n" + SECRET, 1, null, { toString() { throw Error(SECRET); } }])
  void test("malformed correlation data is replaced by null", () => {
    const event = safeSearchErrorEvent(Error("PROVIDER"), value);
    assert.equal(event.requestId, null); assert.equal(JSON.stringify(event).includes(SECRET), false);
  });
void test("model diagnostics accept only the closed checker projection", () => {
  assert.deepEqual(safeSearchErrorEvent(Error("PROVIDER"), ID, diagnostic).diagnostic, diagnostic);
  for (const bad of [{ ...diagnostic, prompt: SECRET }, { ...diagnostic, failure: SECRET }, { ...diagnostic, httpStatus: SECRET }]) {
    const event = safeSearchErrorEvent(Error("PROVIDER"), ID, bad);
    assert.equal(Object.hasOwn(event, "diagnostic"), false); assert.equal(JSON.stringify(event).includes(SECRET), false);
  }
});
void test("default emitter makes one console.error call with a structured string and no exception argument", context => {
  const calls: unknown[][] = [];
  context.mock.method(console, "error", (...args: unknown[]) => { calls.push(args); });
  assert.equal(logSafeSearchError(Error(SECRET), ID, diagnostic), true);
  assert.equal(calls.length, 1); assert.equal(calls[0].length, 1); assert.equal(typeof calls[0][0], "string");
  assert.deepEqual(JSON.parse(calls[0][0] as string), safeSearchErrorEvent(Error(SECRET), ID, diagnostic));
  assert.equal((calls[0][0] as string).includes(SECRET), false);
});
void test("throwing logger cannot replace the error or change private/public client frames", () => {
  const original = Error(SECRET), profile = createSearchProfile(ID, () => {});
  profile.recordModelFailure(original, diagnostic);
  for (const admin of [false, true]) {
    const before = requestErrorFrame(admin, false, profile.modelFailure(original));
    assert.equal(logSafeSearchError(original, ID, profile.modelFailure(original), () => { throw Error(SECRET); }), false);
    assert.deepEqual(requestErrorFrame(admin, false, profile.modelFailure(original)), before);
    assert.equal(profile.modelFailure(Error(SECRET)), undefined);
  }
  assert.equal(original.message, SECRET);
});
const env = { APP_ENV: "production", BRAIN_ADMIN_CHAT_ENABLED: "true",
  NEON_AI_GATEWAY_BASE_URL: "https://ep-example-endpoint.eu-central-1.aws.neon.tech", NEON_AI_GATEWAY_TOKEN: "synthetic-only" };
const input = securityInput([{ role: "user", content: "Explain the public application procedure." }]);
function rawSecurity(usage: Record<string, unknown>) {
  return { model: JEV_MODEL, answers: Object.fromEntries(Object.keys(securityQuestions).map(key => [key, { type: "noul", noul: 0 }])), usage };
}
void test("valid security scores preserve behavior while arbitrary provider usage text is dropped", async () => {
  const traces: Record<string, unknown>[] = []; let reservations = 0, fetches = 0;
  const model = createJevSecurityObserver(env, { reserve: async () => { reservations++; },
    fetch: async () => { fetches++; return Response.json(rawSecurity({ input_tokens: 10, output_tokens: 2, prompt: SECRET, metadata: { secret: SECRET } })); },
    trace: event => traces.push(event),
  });
  const scores = await model(input, new AbortController().signal);
  assert.deepEqual(scores, Object.fromEntries(Object.keys(securityQuestions).map(key => [key, 0])));
  assert.equal(reservations, 1); assert.equal(fetches, 1); assert.equal(traces.length, 1);
  assert.deepEqual(traces[0].usage, { input_tokens: 10, output_tokens: 2 });
  assert.equal(JSON.stringify(traces).includes(SECRET), false);
});
void test("throwing security logger cannot convert valid screening to unavailable or throw", async () => {
  let logCalls = 0;
  const model = createJevSecurityObserver(env, { reserve: async () => {},
    fetch: async () => Response.json(rawSecurity({ input_tokens: 10, output_tokens: 2 })),
    trace: () => { logCalls++; throw Error(SECRET); },
  });
  assert.ok(await model(input, new AbortController().signal)); assert.equal(logCalls, 1);
});
for (const count of [-1, 1.5, 65537, SECRET, null]) void test("invalid usage counter remains fail-closed with no provider usage echo", async () => {
  const traces: Record<string, unknown>[] = [];
  const model = createJevSecurityObserver(env, { reserve: async () => {},
    fetch: async () => Response.json(rawSecurity({ input_tokens: count, output_tokens: 2, extra: SECRET })),
    trace: event => traces.push(event),
  });
  assert.equal(await model(input, new AbortController().signal), null);
  assert.equal(traces.length, 1); assert.equal(traces[0].status, "unavailable");
  assert.equal(Object.hasOwn(traces[0], "usage"), false); assert.equal(JSON.stringify(traces).includes(SECRET), false);
});
void test("unavailable-provider trace failure remains safely unavailable", async () => {
  let fetches = 0;
  const model = createJevSecurityObserver(env, { reserve: async () => {},
    fetch: async () => { fetches++; throw Error(SECRET); }, trace: () => { throw Error(SECRET); },
  });
  assert.equal(await model(input, new AbortController().signal), null); assert.equal(fetches, 1);
});
