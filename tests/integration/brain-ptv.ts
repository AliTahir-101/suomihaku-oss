import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { ptvHybridPlan } from "../../src/lib/brain/ptv-hybrid";
import {
  ptvDocumentId,
  ptvDescription,
} from "../../src/lib/brain/ptv-description";
export async function verifyBrainPtv(db: PrismaClient) {
  for (const [config, text, query] of [
    ["finnish", "päivähoitoa", "päivähoito"],
    ["swedish", "biblioteket", "bibliotek"],
    ["english", "applications", "application"],
    ["russian", "библиотеки", "библиотека"],
  ]) {
    const rows = await db.$queryRawUnsafe<{ matched: boolean }[]>(
      "SELECT (to_tsvector($1::regconfig,$2) @@ plainto_tsquery($1::regconfig,$3)) OR (to_tsvector('simple',$2) @@ to_tsquery('simple',$3 || ':*')) AS matched",
      config,
      text,
      query,
    );
    assert.equal(
      rows[0].matched,
      true,
      "Combined stemming and prefix search must match without changing the source",
    );
  }
  const key = "finland-v1-live";
  await db.ptvCatalogue.upsert({ where: { key }, create: { key }, update: {} });
  const b = await db.ptvBuild.create({
    data: { catalogueKey: key, status: "published", publishedAt: new Date() },
  });
  await db.ptvCatalogue.update({
    where: { key },
    data: { currentBuildId: b.id },
  });
  const vector = Array.from({ length: 768 }, (_, i) => (i === 0 ? 1 : 0)),
    other = Array.from({ length: 768 }, (_, i) => (i === 1 ? 1 : 0));
  const rows = [
    ["local", "179", "fi", "Kirjasto", "Borrow books using your library card."],
    ["remote", "091", "en", "Library", "Borrow books using your library card."],
    [
      "nation",
      "",
      "sv",
      "Bibliotek",
      "Accessible audiobooks are available for registered users.",
    ],
    ["held", "179", "en", "Bad", "Borrow books here."],
    ["old", "179", "en", "Old", "Borrow books here."],
  ];
  for (const [id, area, language, name, description] of rows) {
    await db.ptvEntity.create({
      data: {
        buildId: b.id,
        entity: "service",
        contentId: id,
        name,
        searchText: name,
        areaType: area ? "LimitedArea" : "WholeCountry",
        municipalities: area ? [area] : [],
        regions: [],
        counties: [],
        payload: {},
      },
    });
    const r = ptvDescription({ name, description }, language),
      space = id === "old" ? "ollama/old" : "ollama/test",
      doc = ptvDocumentId(b.id, id, language, space);
    await db.brainPtvDocument.create({
      data: {
        id: doc,
        buildId: b.id,
        serviceId: id,
        language,
        title: name,
        publisherId: "public",
        sourceUrl: "https://www.suomi.fi/services/" + id,
        snapshotPublishedAt: new Date(),
        fingerprint: r.fingerprint,
        sections: r.sections,
        space,
        status: id === "held" ? "held" : "ready",
      },
    });
    await db.$executeRawUnsafe(
      'INSERT INTO "BrainPtvChunk"(id,"documentId",ordinal,text,embedding,language) VALUES($1,$2,0,$3,$4::vector,$5)',
      doc + ":0",
      doc,
      r.chunks[0],
      JSON.stringify(id === "local" ? vector : other),
      language,
    );
  }
  for (const language of ["fi", "sv", "en", "ru"]) {
    const plan = ptvHybridPlan(
      { topic: "services", areas: ["KU179"], year: "latest", detail: "books" },
      "books",
      language,
      "ollama/test",
      vector,
    );
    const result = await db.$queryRawUnsafe<
      { service_id: string; source_language: string }[]
    >(plan.text, ...plan.values);
    assert.equal(result[0].service_id, "local");
    assert.equal(result[0].source_language, "fi");
    assert.ok(
      result.some((x) => x.service_id === "nation"),
      "semantic candidate without keyword survives fusion",
    );
    assert.ok(
      result.every((x) => !["remote", "held", "old"].includes(x.service_id)),
      "scope/status/space constraints",
    );
    assert.equal(new Set(result.map((x) => x.service_id)).size, result.length);
  }
  const plan = ptvHybridPlan(
    { topic: "services", areas: ["KU091"], year: "latest", detail: "books" },
    "books",
    "en",
    "ollama/test",
    vector,
  );
  assert.ok(
    (
      await db.$queryRawUnsafe<{ service_id: string }[]>(
        plan.text,
        ...plan.values,
      )
    ).every((x) => x.service_id !== "local"),
    "new city replaces old city",
  );
  await db.ptvCatalogue.update({
    where: { key },
    data: { currentBuildId: null },
  });
  assert.deepEqual(
    await db.$queryRawUnsafe(plan.text, ...plan.values),
    [],
    "unpublished snapshot never retrieved",
  );
  await db.ptvCatalogue.update({
    where: { key },
    data: { currentBuildId: b.id },
  });
  const ids = await db.brainPtvDocument.findMany({
    where: { buildId: b.id },
    select: { id: true },
  });
  await assert.rejects(() =>
    db.brainPtvDocument.create({
      data: {
        id: ids[0].id,
        buildId: b.id,
        serviceId: "local",
        language: "fi",
        title: "duplicate",
        publisherId: "public",
        sourceUrl: "https://www.suomi.fi",
        snapshotPublishedAt: new Date(),
        fingerprint: "a",
        sections: [],
        space: "ollama/test",
      },
    }),
  );
}
