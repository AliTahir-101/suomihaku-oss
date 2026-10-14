import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cachedDirectory,
  directoryCacheLimit,
  type PublicCache,
} from "../../src/lib/ptv/public-cache";
import { directoryHref } from "../../src/lib/ptv/directory-url";
function memoryCache() {
  const entries = new Map<string, Response>();
  const cache: PublicCache = {
    match: async (key) => entries.get(new Request(key).url)?.clone(),
    put: async (key, response) => {
      entries.set(new Request(key).url, response.clone());
    },
  };
  return { cache, entries };
}
await test("directory cache reuses only the same publication and filters", async () => {
  const { cache } = memoryCache();
  let loads = 0;
  const load = async () => ({ count: ++loads, services: [] });
  assert.equal(
    (await cachedDirectory(cache, ["live", "build-a", "091"], load, 1000))
      .count,
    1,
  );
  assert.equal(
    (await cachedDirectory(cache, ["live", "build-a", "091"], load, 1001))
      .count,
    1,
  );
  assert.equal(
    (await cachedDirectory(cache, ["live", "build-b", "091"], load, 1001))
      .count,
    2,
  );
  assert.equal(
    (await cachedDirectory(cache, ["live", "build-a", "837"], load, 1001))
      .count,
    3,
  );
  assert.equal(
    (await cachedDirectory(cache, ["fixture", "build-a", "091"], load, 1001))
      .count,
    4,
  );
  assert.equal(
    (await cachedDirectory(cache, ["live", "build-a", "091"], load, 301000))
      .count,
    5,
  );
});
await test("invalid, future and oversized cache entries fall back to data reader", async () => {
  for (const body of [
    "bad-json",
    JSON.stringify({ schema: 1, createdAt: 99999, value: { count: 99 } }),
    "x".repeat(directoryCacheLimit + 1),
  ]) {
    const cache: PublicCache = {
      match: async () => new Response(body),
      put: async () => {},
    };
    assert.deepEqual(
      await cachedDirectory(cache, [], async () => ({ count: 7 }), 1000),
      { count: 7 },
    );
  }
});
await test("cache faults are optional and reader failures are never stored", async () => {
  const cache: PublicCache = {
    match: async () => {
      throw Error("unavailable");
    },
    put: async () => {
      throw Error("unavailable");
    },
  };
  assert.deepEqual(
    await cachedDirectory(cache, [], async () => ({ count: 1 })),
    { count: 1 },
  );
  const memory = memoryCache();
  await assert.rejects(
    cachedDirectory(memory.cache, [], async () => {
      throw Error("database");
    }),
    /database/,
  );
  assert.equal(memory.entries.size, 0);
  await cachedDirectory(memory.cache, [], async () => null);
  assert.equal(memory.entries.size, 0);
  await cachedDirectory(memory.cache, [], async () => ({
    data: "x".repeat(directoryCacheLimit),
  }));
  assert.equal(memory.entries.size, 0);
});
await test("directory links omit empty filters and first-page aliases", () => {
  assert.equal(
    directoryHref("en", {
      q: "",
      page: 1,
      municipality: "",
      unknown: "ignored",
    }),
    "/en/services",
  );
  assert.equal(
    directoryHref("fi", { municipality: "091", q: "a & b", page: 2 }),
    "/fi/services?q=a+%26+b&page=2&municipality=091",
  );
});
await test("connection links use a query separator on the unfiltered first page", () => {
  assert.equal(
    directoryHref("en", { page: 1, service: "abc" }),
    "/en/services?service=abc",
  );
  assert.equal(
    directoryHref("en", { page: 2, municipality: "091", service: "abc" }),
    "/en/services?page=2&municipality=091&service=abc",
  );
});
import type { DirectoryMeasurement } from "../../src/lib/ptv/cache-measurement";
import { directoryBypass } from "../../src/lib/ptv/cache-measurement";
await test("measurements are one per read, identify cache paths and contain no request data", async () => {
  const { cache } = memoryCache();
  const events: DirectoryMeasurement[] = [];
  const options = {
    report: (e: DirectoryMeasurement) => {
      events.push({ ...e });
    },
  };
  const secret = "private search and service id";
  await cachedDirectory(
    cache,
    [secret],
    async () => ({ secret }),
    1000,
    options,
  );
  await cachedDirectory(
    cache,
    [secret],
    async () => ({ secret }),
    1001,
    options,
  );
  await cachedDirectory(
    cache,
    [secret],
    async () => ({ secret }),
    301000,
    options,
  );
  assert.deepEqual(
    events.map((e) => [e.outcome, e.write]),
    [
      ["miss", "stored"],
      ["hit", "not_attempted"],
      ["expired", "stored"],
    ],
  );
  assert.ok(!JSON.stringify(events).includes(secret));
  assert.deepEqual(
    Object.keys(events[0]).sort(),
    [
      "event",
      "schema",
      "outcome",
      "write",
      "bypass",
      "readerFailed",
      "durationMs",
    ].sort(),
  );
  assert.ok(
    events.every((e) => Number.isInteger(e.durationMs) && e.durationMs >= 0),
  );
});
await test("bypass reasons, failures and observer faults preserve data behavior", async () => {
  assert.equal(directoryBypass(true, true, 100), "search");
  assert.equal(directoryBypass(false, true, 100), "related");
  assert.equal(directoryBypass(false, false, 51), "deep_page");
  assert.equal(directoryBypass(false, false, 50), "none");
  const events: DirectoryMeasurement[] = [];
  const report = (e: DirectoryMeasurement) => {
    events.push({ ...e });
  };
  await cachedDirectory(undefined, [], async () => ({ count: 1 }), 0, {
    bypass: "related",
    report,
  });
  assert.equal(events[0].bypass, "related");
  assert.equal(events[0].outcome, "bypass");
  await assert.rejects(
    cachedDirectory(
      undefined,
      [],
      async () => {
        throw Error("do not log this");
      },
      0,
      { report },
    ),
  );
  assert.equal(events[1].readerFailed, true);
  assert.equal(events.length, 2);
  assert.ok(!JSON.stringify(events).includes("do not log this"));
  assert.deepEqual(
    await cachedDirectory(undefined, [], async () => ({ count: 1 }), 0, {
      report: () => {
        throw Error("observer");
      },
    }),
    { count: 1 },
  );
  const broken: PublicCache = {
    match: async () => {
      throw Error("read");
    },
    put: async () => {
      throw Error("write");
    },
  };
  await cachedDirectory(broken, [], async () => ({ count: 1 }), 0, { report });
  assert.equal(events[2].outcome, "read_error");
  assert.equal(events[2].write, "error");
  await cachedDirectory(
    memoryCache().cache,
    [],
    async () => ({ data: "x".repeat(directoryCacheLimit) }),
    0,
    { report },
  );
  assert.equal(events[3].write, "oversized");
});
