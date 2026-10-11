import { canRequestAdminSignIn } from "../../src/lib/auth-policy";
import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeEmail,
  isAdminEmail,
  boundedBody,
} from "../../src/lib/auth-policy";
void test("admin requires a verified exact allowlisted email", () => {
  assert.equal(
    isAdminEmail("owner@example.test", null, "owner@example.test"),
    false,
  );
  assert.equal(
    isAdminEmail("OWNER@example.test", new Date(), " owner@example.test "),
    true,
  );
  assert.equal(
    isAdminEmail("owner+other@example.test", new Date(), "owner@example.test"),
    false,
  );
});
void test("email validation rejects recipient injection and ambiguous identifiers", () => {
  assert.equal(normalizeEmail(" Owner@Example.test "), "owner@example.test");
  for (const invalid of [
    "contributor@example.test,contributor@example.test",
    '"a"@b.test',
    "a@@b.test",
    "a\contributor@example.test",
    "contributor@example.test",
  ])
    assert.throws(() => normalizeEmail(invalid));
});
void test("request bodies have an enforced byte ceiling", async () => {
  await assert.rejects(
    boundedBody(
      new Request("http://localhost", {
        method: "POST",
        body: "a".repeat(4097),
      }),
    ),
  );
});

void test("MVP sign-in is deny-by-default and exact admin allowlist only", () => {
  assert.equal(
    canRequestAdminSignIn("ADMIN@example.test", " admin@example.test "),
    true,
  );
  assert.equal(
    canRequestAdminSignIn("other@example.test", "admin@example.test"),
    false,
  );
  assert.equal(canRequestAdminSignIn("admin@example.test", ""), false);
  assert.equal(
    canRequestAdminSignIn("admin+alias@example.test", "admin@example.test"),
    false,
  );
  assert.equal(canRequestAdminSignIn("invalid", "invalid"), false);
});
