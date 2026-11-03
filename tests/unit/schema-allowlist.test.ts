import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { generateSchemaAllowlist } from "../../scripts/generate-schema-allowlist";

void test("generated schema allowlist is current", async () => {
  const expected = await generateSchemaAllowlist();
  const actual = await readFile("src/lib/generated/schema-allowlist.ts", "utf8");
  assert.equal(
    actual,
    expected,
    "schema-allowlist.ts is out of date; run: npx tsx scripts/generate-schema-allowlist.ts",
  );
});

void test("schema allowlist contains expected identifiers", async () => {
  const {
    schemaTables,
    schemaColumns,
    schemaConstraints,
  } = await import("../../src/lib/generated/schema-allowlist");

  assert.ok(schemaTables.has("User"), "User table");
  assert.ok(schemaTables.has("Session"), "Session table");
  assert.ok(schemaTables.has("JobRun"), "JobRun table");

  assert.ok(schemaColumns.has("email"), "email column");
  assert.ok(schemaColumns.has("sessionToken"), "sessionToken column");
  assert.ok(schemaColumns.has("errorCode"), "errorCode column");

  assert.ok(schemaConstraints.has("User_pkey"), "User_pkey constraint");
  assert.ok(schemaConstraints.has("User_email_key"), "User_email_key constraint");
  assert.ok(schemaConstraints.has("Session_userId_fkey"), "Session_userId_fkey constraint");
});
