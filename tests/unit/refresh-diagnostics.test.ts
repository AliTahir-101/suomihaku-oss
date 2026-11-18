import { test } from "node:test";
import assert from "node:assert/strict";
import { refreshDiagnostics } from "../../src/lib/refresh-diagnostics";

void test("diagnostics discard raw connection strings, personal values, key dumps and tokens", () => {
  for (const message of [
    "postgresql://login:password@db.example/private?token=secret",
    "email=person@example.test from 192.0.2.1",
    "Key (email)=(person@example.test) already exists",
    "user 00000000-0000-4000-8000-123456789012 failed",
    "Bearer eyJhbGciOiJIUzI1NiJ9.private.signature api_key=sk-secret123",
    "password='literal' token=unquoted-secret",
    'value "private" `other-private`',
  ]) {
    const result = refreshDiagnostics(new Error(message));
    assert.deepEqual(result, { errorName: "Error" });
    assert.ok(!JSON.stringify(result).includes(message));
  }
});

void test("Prisma native and adapter errors retain only codes and known schema identifiers", () => {
  const error = Object.assign(new Error("private SQL and values"), {
    name: "PrismaClientKnownRequestError",
    code: "P2010",
    meta: {
      modelName: "WeatherHistoryDay",
      driverAdapterError: {
        cause: {
          originalCode: "42501",
          table: "WeatherHistoryDay",
          column: "day",
          constraint: "WeatherHistoryDay_pkey",
          originalMessage: "private",
        },
      },
    },
  });
  assert.deepEqual(refreshDiagnostics(error), {
    errorName: "PrismaClientKnownRequestError",
    prismaCode: "P2010",
    sqlState: "42501",
    model: "WeatherHistoryDay",
    table: "WeatherHistoryDay",
    column: "day",
    constraint: "WeatherHistoryDay_pkey",
    detail: "Database permission denied",
  });
  assert.equal(
    refreshDiagnostics({ code: "23505" }).detail,
    "Unique constraint violation",
  );
  assert.equal(refreshDiagnostics({ code: "P2028" }).prismaCode, "P2028");
  assert.equal(
    refreshDiagnostics({ code: "P2002", meta: { target: ["stationId"] } })
      .column,
    "stationId",
  );
  assert.equal(
    refreshDiagnostics({ code: "P2002", meta: { target: ["private_token"] } })
      .column,
    undefined,
  );
  assert.equal(
    refreshDiagnostics(new Error("PTV_IMPORT_FAILED", { cause: error }))
      .sqlState,
    "42501",
  );
});

void test("untrusted names and identifier-shaped secrets are not diagnostics; cycles are bounded", () => {
  const error: Record<string, unknown> = {
    name: "SECRET_TOKEN",
    code: "token",
    table: "secret_token",
    column: "private_value",
    constraint: "sensitive",
    modelName: "person",
  };
  error.cause = error;
  assert.deepEqual(refreshDiagnostics(error), { errorName: "unknown" });
  assert.equal(refreshDiagnostics(null).errorName, "unknown");
  assert.equal(
    refreshDiagnostics(new TypeError("private")).errorName,
    "TypeError",
  );
});

void test("wrapper errors expose the root cause name and allowlisted reason, never the raw message", () => {
  const root = Object.assign(new Error("private SQL and the connection string"), {
    name: "PrismaClientKnownRequestError",
    code: "P2024",
  });
  const wrapped = new Error("PTV_IMPORT_FAILED", { cause: root });
  const result = refreshDiagnostics(wrapped);
  assert.equal(result.errorName, "PrismaClientKnownRequestError");
  assert.deepEqual(result.causeNames, ["Error", "PrismaClientKnownRequestError"]);
  assert.equal(result.prismaCode, "P2024");
  assert.equal(result.detail, "Database connection pool timeout");
  assert.ok(!JSON.stringify(result).includes("private SQL"));
  assert.ok(!JSON.stringify(result).includes("connection string"));
  assert.ok(!JSON.stringify(result).includes("PTV_IMPORT_FAILED"));
  const phrase = refreshDiagnostics(new Error("Network connection lost."));
  assert.equal(phrase.detail, "Network connection lost");
  assert.ok(!JSON.stringify(phrase).includes("Network connection lost."));
});
