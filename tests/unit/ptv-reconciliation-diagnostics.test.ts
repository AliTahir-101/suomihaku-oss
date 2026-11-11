import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PtvReconciliationError,
  sanitizePtvReconciliationDiagnostic,
  type PtvReconciliationDiagnostic,
} from "../../src/lib/ptv/reconciliation-diagnostics";
import { refreshDiagnostics } from "../../src/lib/refresh-diagnostics";

const diagnostic: PtvReconciliationDiagnostic = {
  reason: "total-changed",
  resource: "service",
  feed: "published",
  page: 2,
  attempt: 3,
  expected: 704,
  observed: 705,
};

void test("PTV failure keeps its application code and survives cause wrapping and persisted JSON", () => {
  const inner = new PtvReconciliationError(diagnostic);
  assert.equal(inner.message, "PTV_RECONCILIATION_EXHAUSTED");
  const wrapped = new Error("PTV_IMPORT_FAILED", { cause: inner });
  const safe = refreshDiagnostics(wrapped);
  assert.deepEqual(safe, { errorName: "Error", ptv: diagnostic });
  assert.deepEqual(refreshDiagnostics(JSON.parse(JSON.stringify(safe))), safe);
  assert.equal(Object.hasOwn(safe, "message"), false);
  assert.equal(Object.hasOwn(safe, "stack"), false);
});

void test("PTV diagnostics project closed values and omit arbitrary source or credential fields", () => {
  const untrusted = {
    ...diagnostic,
    contentId: "00000000-0000-4000-8000-123456789012",
    token: "sk-secret123",
    message: "postgresql://login:password@db.example/private",
    record: { email: "person@example.test" },
    url: "https://api.example.test?key=private",
  };
  assert.deepEqual(sanitizePtvReconciliationDiagnostic(untrusted), diagnostic);
  assert.deepEqual(refreshDiagnostics({ ptv: untrusted }).ptv, diagnostic);
  for (const key of ["reason", "resource", "feed"] as const) {
    assert.equal(
      sanitizePtvReconciliationDiagnostic({
        ...diagnostic,
        [key]: untrusted.token,
      }),
      undefined,
    );
  }
});

void test("PTV diagnostics reject nonfinite, fractional and out-of-range counters", () => {
  for (const key of ["page", "attempt", "expected", "observed"] as const) {
    for (const value of [-1, 1.5, Infinity, NaN, "2", null]) {
      assert.equal(
        sanitizePtvReconciliationDiagnostic({ ...diagnostic, [key]: value }),
        undefined,
      );
    }
  }
  for (const [key, value] of [
    ["page", 0],
    ["page", 5001],
    ["attempt", 8],
    ["expected", 500001],
    ["observed", 500001],
  ] as const) {
    assert.equal(
      sanitizePtvReconciliationDiagnostic({ ...diagnostic, [key]: value }),
      undefined,
    );
  }
  const bounds = {
    ...diagnostic,
    page: 5000,
    attempt: 7,
    expected: 0,
    observed: 500000,
  };
  assert.deepEqual(sanitizePtvReconciliationDiagnostic(bounds), bounds);
});

void test("PTV diagnostics do not evaluate accessors or accept inherited data", () => {
  const withAccessor = { ...diagnostic };
  Object.defineProperty(withAccessor, "reason", {
    get() {
      throw Error("SECRET_GETTER_MUST_NOT_RUN");
    },
  });
  assert.equal(sanitizePtvReconciliationDiagnostic(withAccessor), undefined);
  assert.equal(
    sanitizePtvReconciliationDiagnostic(Object.create(diagnostic)),
    undefined,
  );
  assert.equal(
    sanitizePtvReconciliationDiagnostic(
      new Proxy(
        {},
        {
          getOwnPropertyDescriptor() {
            throw Error("PRIVATE_PROXY_MUST_NOT_ESCAPE");
          },
        },
      ),
    ),
    undefined,
  );
  assert.deepEqual(
    refreshDiagnostics({
      get ptv() {
        throw Error("SECRET_GETTER_MUST_NOT_RUN");
      },
    }),
    { errorName: "unknown" },
  );
});

void test("PTV diagnostic extraction is bounded through cyclic causes and ignores an invalid outer field", () => {
  const inner = new PtvReconciliationError(diagnostic);
  const outer: Record<string, unknown> = {
    ptv: { ...diagnostic, page: -1 },
    cause: inner,
  };
  outer.meta = outer;
  assert.deepEqual(refreshDiagnostics(outer).ptv, diagnostic);
  let deep: unknown = inner;
  for (let level = 0; level < 17; level++) deep = { cause: deep };
  assert.equal(refreshDiagnostics(deep).ptv, undefined);
});

void test("every PTV reconciliation reason and resource survives without inventing counters", () => {
  for (const reason of [
    "total-changed",
    "content-changed",
    "unique-count-mismatch",
    "resource-repair-exhausted",
    "verification-rounds-exhausted",
    "legacy-repair-exhausted",
  ] as const) {
    for (const resource of [
      "organization",
      "general-description",
      "service",
      "service-channel",
      "connection",
    ] as const) {
      const value = { reason, resource, feed: "current", page: 1 } as const;
      assert.deepEqual(sanitizePtvReconciliationDiagnostic(value), value);
    }
  }
});
