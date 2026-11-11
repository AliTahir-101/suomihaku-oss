import { test } from "node:test";
import assert from "node:assert/strict";
import { ptvTransport } from "../../src/lib/ptv/transport";
import {
  PtvWorkYield,
  ptvInvocationBytes,
  ptvInvocationOperations,
  ptvInvocationRequests,
  ptvResponseBytes,
  ptvWorkBudget,
} from "../../src/lib/ptv/work-budget";

void test("PTV work bursts default to eight operations and can only be reduced", () => {
  const budget = ptvWorkBudget(110000, undefined, () => 0);
  for (let operation = 0; operation < ptvInvocationOperations; operation++)
    assert.equal(budget.startOperation(), true);
  assert.equal(budget.startOperation(), false);
  assert.equal(budget.startOperation(), false);
  const single = ptvWorkBudget(110000, 1, () => 0);
  assert.equal(single.startOperation(), true);
  assert.equal(single.startOperation(), false);
  for (const invalid of [0, -1, 1.5, 9, Infinity, NaN])
    assert.throws(
      () => ptvWorkBudget(110000, invalid, () => 0),
      /PTV_WORK_POLICY/,
    );
});

void test("PTV clock admission retains fetch, transaction and finalization headroom", () => {
  let clock = 60000;
  const budget = ptvWorkBudget(110000, undefined, () => clock);
  assert.equal(budget.startOperation(), true);
  assert.doesNotThrow(() => budget.beforeRequest());
  clock++;
  assert.equal(budget.startOperation(), false);
  assert.throws(() => budget.beforeRequest(), PtvWorkYield);
  assert.equal(budget.canPublish(), true);
  clock = 65000;
  assert.throws(() => budget.beforeRequest(), PtvWorkYield);
  assert.equal(budget.canPublish(), true);
  clock++;
  assert.throws(() => budget.beforeRequest(), PtvWorkYield);
  assert.equal(budget.canPublish(), false);
  assert.equal(budget.startOperation(), false);
});

void test("PTV transport rechecks time after pacing and yields without a fetch or retry", async () => {
  const start = Date.now(),
    deadline = start + 110000;
  let clock = start,
    reservations = 0,
    requests = 0;
  const budget = ptvWorkBudget(deadline, undefined, () => clock);
  assert.equal(budget.startOperation(), true);
  const read = ptvTransport(
    "fixture-only-key",
    async () => {
      reservations++;
      clock = deadline - 49999;
    },
    deadline,
    async () => {
      requests++;
      return new Response("{}");
    },
    undefined,
    budget,
  );
  await assert.rejects(read(1), PtvWorkYield);
  assert.equal(reservations, 1);
  assert.equal(requests, 0);
  assert.equal(budget.startOperation(), false);
  await assert.rejects(read(1), PtvWorkYield);
  assert.equal(requests, 0);
  assert.equal(reservations, 2);
});

void test("two PTV transports share the 24-attempt ceiling including HTTP retries", async () => {
  const deadline = Date.now() + 110000;
  const budget = ptvWorkBudget(deadline);
  let requests = 0,
    reservations = 0;
  const fetcher: typeof fetch = async () => {
    requests++;
    return requests % 3 === 0
      ? new Response('{"ok":true}')
      : new Response("", { status: 503, headers: { "retry-after": "0" } });
  };
  const reserve = async () => {
    reservations++;
  };
  const census = ptvTransport(
    "fixture-only-key",
    reserve,
    deadline,
    fetcher,
    undefined,
    budget,
  );
  const changes = ptvTransport(
    "fixture-only-key",
    reserve,
    deadline,
    fetcher,
    undefined,
    budget,
  );
  for (let batch = 0; batch < 8; batch++)
    assert.deepEqual(await (batch % 2 ? changes : census)(1), { ok: true });
  assert.equal(requests, ptvInvocationRequests);
  assert.equal(reservations, ptvInvocationRequests);
  assert.equal(budget.startOperation(), false);
  await assert.rejects(census(1), PtvWorkYield);
  assert.equal(requests, ptvInvocationRequests);
});

void test("PTV retries stop when pacing consumes remaining headroom", async () => {
  const start = Date.now(),
    deadline = start + 110000;
  let clock = start,
    reservations = 0,
    requests = 0;
  const budget = ptvWorkBudget(deadline, undefined, () => clock);
  const read = ptvTransport(
    "fixture-only-key",
    async () => {
      if (++reservations === 2) clock = deadline - 49999;
    },
    deadline,
    async () => {
      requests++;
      return new Response("", { status: 503, headers: { "retry-after": "0" } });
    },
    undefined,
    budget,
  );
  await assert.rejects(read(1), PtvWorkYield);
  assert.equal(requests, 1);
  assert.equal(reservations, 2);
});

void test("PTV response admission shares twelve MiB across transports and leaves room for a full response", async () => {
  const deadline = Date.now() + 110000;
  const budget = ptvWorkBudget(deadline);
  const body = '"' + "x".repeat(ptvResponseBytes - 2) + '"';
  assert.equal(new TextEncoder().encode(body).length, ptvResponseBytes);
  let requests = 0;
  const fetcher: typeof fetch = async () => {
    requests++;
    return new Response(body);
  };
  const census = ptvTransport(
    "fixture-only-key",
    async () => {},
    deadline,
    fetcher,
    undefined,
    budget,
  );
  const changes = ptvTransport(
    "fixture-only-key",
    async () => {},
    deadline,
    fetcher,
    undefined,
    budget,
  );
  for (let page = 0; page < 6; page++) {
    assert.equal(budget.startOperation(), true);
    const result = await (page % 2 ? changes : census)(1);
    assert.equal((result as string).length, ptvResponseBytes - 2);
  }
  assert.equal(requests * ptvResponseBytes, ptvInvocationBytes);
  assert.equal(budget.startOperation(), false);
  await assert.rejects(changes(1), PtvWorkYield);
  assert.equal(requests, 6);
});

void test("PTV transport rejects a single response above two MiB without retry", async () => {
  const deadline = Date.now() + 110000;
  const budget = ptvWorkBudget(deadline);
  let requests = 0;
  const read = ptvTransport(
    "fixture-only-key",
    async () => {},
    deadline,
    async () => {
      requests++;
      return new Response('"' + "x".repeat(ptvResponseBytes - 1) + '"');
    },
    undefined,
    budget,
  );
  await assert.rejects(read(1), /Body too large/);
  assert.equal(requests, 1);
});

void test("PTV byte accounting rejects invalid sizes and reserves a full response before dispatch", () => {
  const budget = ptvWorkBudget(110000, undefined, () => 0);
  for (const size of [-1, 1.5, Infinity, NaN, ptvResponseBytes + 1])
    assert.throws(() => budget.received(size), /PTV_BYTE_BUDGET/);
  budget.received(0);
  for (let page = 0; page < 5; page++) budget.received(ptvResponseBytes);
  assert.doesNotThrow(() => budget.beforeRequest());
  budget.received(1);
  assert.throws(() => budget.beforeRequest(), PtvWorkYield);
  assert.equal(budget.startOperation(), false);
});
