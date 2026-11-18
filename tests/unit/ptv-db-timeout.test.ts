import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  failsPtvStagingBuild,
  isPtvDbTimeout,
  isPtvTransientErrorCode,
  ptvDbTimeoutRequeues,
  ptvStagingFailureCodes,
  ptvTransientRetryCount,
  ptvTransientRequeues,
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

void test("pool, reachability and driver connection errors are treated as timeouts", () => {
  for (const code of ["P2024", "P1001", "P1002", "P1008", "P1017"]) {
    assert.equal(
      isPtvDbTimeout(Object.assign(Error("x"), { code })),
      true,
      code,
    );
    assert.equal(
      isPtvDbTimeout(Error("wrapped", { cause: Object.assign(Error("x"), { code }) })),
      true,
      code,
    );
  }
  assert.equal(
    isPtvDbTimeout(Error("Timed out fetching a new connection from the connection pool.")),
    true,
  );
  assert.equal(isPtvDbTimeout(Error("Network connection lost.")), true);
  assert.equal(isPtvDbTimeout(Error("Hyperdrive connection failed")), true);
  assert.equal(isPtvDbTimeout(Error("connect timeout")), true);
  assert.equal(
    isPtvDbTimeout(
      Object.assign(Error("x"), {
        meta: {
          driverAdapterError: {
            cause: { message: "Network connection lost." },
          },
        },
      }),
    ),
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

void test("unknown and transient codes keep the staging build and are requeued", () => {
  assert.equal(retryable("PTV_DB_TIMEOUT"), true);
  assert.equal(retryable("PTV_IMPORT_FAILED"), true);
  assert.equal(isPtvTransientErrorCode("PTV_DB_TIMEOUT"), true);
  assert.equal(isPtvTransientErrorCode("PTV_IMPORT_FAILED"), true);
  assert.equal(isPtvTransientErrorCode("PTV_NETWORK"), true);
  assert.equal(isPtvTransientErrorCode("PTV_SCHEMA"), false);
  assert.equal(failsPtvStagingBuild("PTV_DB_TIMEOUT"), false);
  assert.equal(failsPtvStagingBuild("PTV_IMPORT_FAILED"), false);
  assert.equal(failsPtvStagingBuild("PTV_SCHEMA"), true);
  assert.equal(failsPtvStagingBuild("PTV_DUPLICATE"), true);
  assert.ok(!ptvStagingFailureCodes.includes("PTV_IMPORT_FAILED" as never));
  assert.ok(!ptvStagingFailureCodes.includes("PTV_DB_TIMEOUT" as never));
  assert.equal(ptvTransientRequeues, ptvDbTimeoutRequeues);
  assert.ok(
    Number.isInteger(ptvTransientRequeues) &&
      ptvTransientRequeues > 0 &&
      ptvTransientRequeues <= 10,
  );
  assert.equal(ptvTransientRetryCount(null), 0);
  assert.equal(ptvTransientRetryCount({ ptvDbTimeouts: 2 }), 2);
  assert.equal(ptvTransientRetryCount({ ptvTransientRetries: 3, ptvDbTimeouts: 1 }), 3);
  assert.ok(Number.isNaN(ptvTransientRetryCount({ ptvTransientRetries: 1.5 })));
  const source = readFileSync("src/lib/ptv/national-import.ts", "utf8");
  assert.match(source, /failsPtvStagingBuild\(code\)/);
  assert.equal(source.includes("PTV_IMPORT_FAILED"), true);
  const jobs = readFileSync("src/lib/jobs.ts", "utf8");
  assert.match(jobs, /isPtvTransientErrorCode\(errorCode\)/);
  assert.match(jobs, /ptvTransientRetries/);
  assert.match(jobs, /resets the consecutive transient counter/);
});
