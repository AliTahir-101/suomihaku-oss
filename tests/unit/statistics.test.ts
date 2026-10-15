import test from "node:test";
import assert from "node:assert/strict";
import fixture from "../fixtures/statfin/population-2020-2025.json";
import metadata from "../fixtures/statfin/metadata.json";
import {
  plan,
  object,
  area,
  measure,
  time,
} from "../../src/lib/statistics/catalogue";
import { decode, orderedIndex } from "../../src/lib/statistics/jsonstat";
import { transport } from "../../src/lib/statistics/transport";
const years = ["2020", "2021", "2022", "2023", "2024", "2025"];
void test("approved population values, coordinates and permuted dimensions", () => {
  assert.deepEqual(plan(metadata).years, years);
  const base = decode(fixture, years);
  assert.deepEqual(
    base.rows.map((r) => r.value),
    ["5533793", "5548241", "5563970", "5603851", "5635971", "5652881"],
  );
  const permuted = { ...fixture, id: [time, area, measure], size: [6, 1, 1] };
  assert.deepEqual(decode(permuted, years).rows, base.rows);
  assert.deepEqual(orderedIndex(["SSS"]), ["SSS"]);
  assert.throws(() => orderedIndex({ a: 1, b: 3 }));
});
void test("missing never becomes zero; invalid values, statuses and schema are rejected", () => {
  const missing = { ...fixture, value: [null, ...fixture.value.slice(1)] };
  assert.equal(decode(missing, years).rows[0].status, "missing");
  assert.equal(
    decode({ ...fixture, value: [0, ...fixture.value.slice(1)] }, years).rows[0]
      .value,
    "0",
  );
  assert.throws(() => decode({ ...fixture, status: { "0": ":" } }, years));
  assert.throws(() =>
    decode({ ...fixture, value: [1.5, ...fixture.value.slice(1)] }, years),
  );
  assert.throws(() =>
    decode({ ...fixture, value: fixture.value.slice(1) }, years),
  );
  const changed = object(structuredClone(fixture));
  object(object(object(object(changed.dimension)[measure]).category).unit)[
    "vaerak-vaesto"
  ] = { base: "percent", decimals: 0 };
  assert.throws(() => decode(changed, years));
});
void test("transport enforces retries, redirect policy, call reservations and byte ceiling", async () => {
  let calls = 0,
    reservations = 0;
  const read = transport(
    async () => {
      reservations++;
    },
    Date.now() + 10000,
    async (_url, init) => {
      assert.equal(init?.redirect, "manual");
      calls++;
      return calls < 3
        ? new Response("", { status: 429, headers: { "Retry-After": "0" } })
        : Response.json({ ok: true });
    },
  );
  assert.deepEqual(await read(), { ok: true });
  assert.equal(calls, 3);
  assert.equal(reservations, 3);
  let permanent = 0;
  await assert.rejects(
    transport(
      async () => {},
      Date.now() + 10000,
      async () => {
        permanent++;
        return new Response("", { status: 404 });
      },
    )(),
  );
  assert.equal(permanent, 1);
  await assert.rejects(
    transport(
      async () => {},
      Date.now() + 10000,
      async () => new Response(" ".repeat(2 * 1024 * 1024 + 1)),
    )(),
  );
  await assert.rejects(
    transport(
      async () => {},
      Date.now() + 10000,
      async () =>
        new Response("", { status: 429, headers: { "Retry-After": "3600" } }),
    )(),
  );
});
