import test from "node:test";
import assert from "node:assert/strict";
import fixture from "../fixtures/ptv/services.json";
import {
  decodeServicePage,
  ptvQuery,
  publicServiceUrl,
} from "../../src/lib/ptv/contract";
import { ptvTransport } from "../../src/lib/ptv/transport";
void test("PTV contract validates scope, pages and citation URLs", () => {
  assert.equal(decodeServicePage(fixture, 1).items.length, 3);
  assert.throws(
    () => decodeServicePage({ ...fixture, totalItems: 4 }, 1),
    /PTV_PAGINATION/,
  );
  const bad = structuredClone(fixture);
  bad.items[0].area.municipalities = ["049"];
  assert.throws(() => decodeServicePage(bad, 1), /PTV_SCOPE/);
  assert.throws(() => ptvQuery(11), /BUDGET/);
  assert.throws(() => publicServiceUrl("https://evil.test"), /SCHEMA/);
  assert.match(
    publicServiceUrl(fixture.items[0].contentId),
    /^https:\/\/www.suomi.fi\/services\//,
  );
});
void test("PTV key stays on the fixed origin and authentication errors do not retry", async () => {
  let calls = 0;
  const read = ptvTransport(
    "test-only-secret",
    async () => {},
    Date.now() + 10000,
    async (input, init) => {
      calls++;
      assert.equal(
        new URL(String(input)).hostname,
        "api-gw.palvelutietovaranto.suomi.fi",
      );
      assert.equal(
        new Headers(init?.headers).get("x-api-key"),
        "test-only-secret",
      );
      assert.equal(init?.redirect, "manual");
      return new Response("private error", { status: 401 });
    },
  );
  await assert.rejects(read(1), /^Error: PTV_AUTH$/);
  assert.equal(calls, 1);
});
void test("PTV respects retry-after and refuses retry beyond its run budget", async () => {
  const read = ptvTransport(
    "test",
    async () => {},
    Date.now() + 1000,
    async () =>
      new Response("", { status: 429, headers: { "retry-after": "100" } }),
  );
  await assert.rejects(read(1), /PTV_DEFERRED/);
});
