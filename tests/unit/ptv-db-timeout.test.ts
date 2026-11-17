import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  isPtvDbTimeout,
  ptvDbTimeoutRequeues,
} from "../../src/lib/ptv/db-timeout";
import { retryable } from "../../src/lib/refresh-retry";

void test("transaction and statement timeouts are recognised by fixed codes and phrases", () => {
  const p2028 = Object.assign(Error("x"), { code: "P2028" });
  assert.equal(isPtvDbTimeout(p2028), true);
  assert.equal(isPtvDbTimeout(Error("wrapped", { cause: p2028 })), true);
  assert.equal(
    isPtvDbTimeout(Object.assign(Error("x"), { code: "57014" })),
    true,
  );
  assert.equal(
    isPtvDbTimeout(Object.assign(Error("x"), { meta: { code: "57014" } })),
    true,
  );
  assert.equal(
    isPtvDbTimeout(
      Error(
        "Transaction API error: Transaction already closed: A query cannot be executed on an expired transaction.",
      ),
    ),
    true,
  );
  assert.equal(
    isPtvDbTimeout(Error("Unable to start a transaction in the given time.")),
    true,
  );
});

void test("data, integrity and unknown failures are not treated as timeouts", () => {
  assert.equal(
    isPtvDbTimeout(Object.assign(Error("x"), { code: "P2002" })),
    false,
  );
  assert.equal(isPtvDbTimeout(Error("PTV_SCHEMA")), false);
  assert.equal(isPtvDbTimeout(Error("boom")), false);
  assert.equal(isPtvDbTimeout(null), false);
  assert.equal(isPtvDbTimeout("P2028"), false);
});

void test("PTV_DB_TIMEOUT is retryable, bounded, and never fails the staging build", () => {
  assert.equal(retryable("PTV_DB_TIMEOUT"), true);
  assert.ok(
    Number.isInteger(ptvDbTimeoutRequeues) &&
      ptvDbTimeoutRequeues > 0 &&
      ptvDbTimeoutRequeues <= 10,
  );
  const source = readFileSync("src/lib/ptv/national-import.ts", "utf8");
  const failedList = source.slice(
    source.indexOf('"PTV_CHANGED_DURING_RUN"'),
    source.indexOf("].includes(code)"),
  );
  assert.ok(failedList.length > 0);
  assert.equal(failedList.includes("PTV_DB_TIMEOUT"), false);
  assert.match(source, /isPtvDbTimeout\(error\)\s*\?\s*"PTV_DB_TIMEOUT"/);
});
