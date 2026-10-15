import { verifyStatisticsCache } from "./statistics-cache";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { readNationalDirectory } from "../../src/lib/ptv/read-directory";
import { nationalKey } from "../../src/lib/ptv/national-contract";
import type { PublicCache } from "../../src/lib/ptv/public-cache";

export async function verifyRelatedCache(db: PrismaClient, queries: string[]) {
  const key = nationalKey("fixture");
  const previous = await db.ptvCatalogue.findUniqueOrThrow({ where: { key } });
  const savedEnv = process.env.APP_ENV;
  const savedCache = Object.getOwnPropertyDescriptor(globalThis, "caches");
  const entries = new Map<string, Response>();
  const cache: PublicCache = {
    match: async (key) => entries.get(new Request(key).url)?.clone(),
    put: async (key, response) => {
      entries.set(new Request(key).url, response.clone());
    },
  };
  const id = (i: number) =>
    "00000000-aaaa-4000-8000-" + String(i).padStart(12, "0");
  const makeBuild = async (label: string) => {
    const build = await db.ptvBuild.create({
      data: { catalogueKey: key, status: "published", publishedAt: new Date() },
    });
    const common = {
      buildId: build.id,
      searchText: "test",
      areaType: "LimitedArea",
      municipalities: ["091"],
      regions: [],
      counties: [],
      payload: {},
    };
    await db.ptvEntity.createMany({
      data: [
        { ...common, entity: "organization", contentId: id(100), name: label },
        ...Array.from({ length: 25 }, (_, i) => ({
          ...common,
          entity: "service",
          contentId: id(i),
          organizationId: id(100),
          payload: {
            serviceClasses: [i % 2 === 0 ? "P10.1" : "P1.1"],
            serviceLanguages: [i % 3 === 0 ? "en" : "fi"],
            languageVersions: { en: { name: "An English description" } },
          },
          name: `${label} service ${String(i).padStart(2, "0")}`,
        })),
      ],
    });
    return build;
  };
  const read = (related = id(0), page = 1, area = "", q = "") =>
    readNationalDirectory(db, "fixture", q, page, area, "", "", related);
  try {
    // The database is the harness's disposable localhost database. Only cache/env are simulated.
    Object.defineProperty(globalThis, "caches", {
      configurable: true,
      value: { open: async () => cache },
    });
    process.env.APP_ENV = "production";
    const first = await makeBuild("First");
    await db.ptvCatalogue.update({
      where: { key },
      data: { currentBuildId: first.id },
    });
    const a = await read();
    assert.equal(a?.count, 24);
    assert.equal(a?.services.length, 20);
    assert.ok(a?.services.every((s) => s.contentId !== id(0)));
    queries.length = 0;
    assert.deepEqual(await read(id(0).toUpperCase()), a);
    assert.ok(
      queries.some((q) => q.includes('"PtvCatalogue"')),
      "publication pointer stays fresh",
    );
    assert.ok(
      !queries.some((q) => q.includes('"PtvEntity"')),
      "a hit avoids all entity and relationship reads",
    );
    const discovery = (category: string, language: string, area = "091") =>
      readNationalDirectory(
        db,
        "fixture",
        "",
        1,
        area,
        "",
        "",
        id(0),
        category,
        language,
      );
    const workEnglish = await discovery("work", "en");
    assert.equal(workEnglish?.count, 4);
    assert.ok(
      workEnglish?.services.every((s) =>
        [6, 12, 18, 24].map(id).includes(s.contentId),
      ),
    );
    assert.equal((await discovery("work", "fi"))?.count, 8);
    assert.equal((await discovery("housing", "en"))?.count, 4);
    assert.equal((await discovery("work", "hi"))?.count, 0);
    assert.equal(
      (
        await readNationalDirectory(
          db,
          "fixture",
          "",
          1,
          "837",
          "",
          "",
          "",
          "work",
          "en",
        )
      )?.count,
      0,
    );
    queries.length = 0;
    assert.deepEqual(await discovery("work", "en"), workEnglish);
    assert.ok(
      !queries.some((q) => q.includes('"PtvEntity"')),
      "filtered cache hit avoids entity reads",
    );
    const b = await read(id(1));
    assert.equal(b?.relatedTo?.id, id(1));
    assert.ok(b?.services.some((s) => s.contentId === id(0)));
    assert.ok(b?.services.every((s) => s.contentId !== id(1)));
    const page2 = await read(id(0), 2);
    assert.equal(page2?.services.length, 4);
    assert.ok(
      page2?.services.every(
        (s) => !a?.services.some((x) => x.contentId === s.contentId),
      ),
    );
    await read(id(0), 1, "091");
    const size = entries.size;
    await assert.rejects(read(id(999)), /unavailable/);
    await assert.rejects(read("bad-id"), /PTV_ID/);
    await assert.rejects(read(id(0), 1, "837"), /unavailable/);
    assert.equal(
      entries.size,
      size,
      "unknown/out-of-coverage IDs are not cached",
    );
    await read(id(0), 1, "", "test");
    await read(id(0), 51);
    assert.equal(entries.size, size, "search and deep pages bypass");
    const second = await makeBuild("Second");
    // A staging/failed job cannot change readers until the publication pointer is switched.
    await db.ptvBuild.update({
      where: { id: second.id },
      data: { status: "failed" },
    });
    assert.equal((await read())?.build.id, first.id);
    await db.ptvBuild.update({
      where: { id: second.id },
      data: { status: "published" },
    });
    await db.ptvCatalogue.update({
      where: { key },
      data: { currentBuildId: second.id },
    });
    const updated = await read();
    assert.equal(updated?.build.id, second.id);
    assert.equal(updated?.relatedTo?.organization, "Second");
    assert.ok(updated?.services.every((s) => s.name.startsWith("Second")));
    // No global purge was needed; old immutable keys may still exist safely.
    assert.ok(entries.size > size);
    const cacheCount = entries.size;
    await db.ptvCatalogue.update({
      where: { key },
      data: { currentBuildId: null },
    });
    assert.equal(await read(), null);
    assert.equal(entries.size, cacheCount);
    await verifyStatisticsCache(db, queries);
    console.log(
      "PASS related cache: selected-service exclusion, count/paging, coverage, publication switch, failed import, fresh pointer and zero entity queries on hit",
    );
  } finally {
    await db.ptvCatalogue.update({
      where: { key },
      data: { currentBuildId: previous.currentBuildId },
    });
    if (savedEnv === undefined) Reflect.deleteProperty(process.env, "APP_ENV");
    else process.env.APP_ENV = savedEnv;
    if (savedCache) Object.defineProperty(globalThis, "caches", savedCache);
    else Reflect.deleteProperty(globalThis, "caches");
  }
}
