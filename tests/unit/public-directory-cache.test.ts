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
