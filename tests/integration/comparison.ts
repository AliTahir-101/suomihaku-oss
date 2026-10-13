import {
  readComparisonLanguageCatalogue,
  readComparisonLanguageRows,
} from "../../src/lib/statistics/read-comparison-languages";
import { readServiceComparison } from "../../src/lib/ptv/read-comparison";
import { nationalKey } from "../../src/lib/ptv/national-contract";
import assert from "node:assert/strict";
import type { PrismaClient, Prisma } from "@prisma/client";
import { readComparison } from "../../src/lib/statistics/read-comparison";
import { commonComparisonYears } from "../../src/lib/statistics/comparison";
export async function verifyComparison(db: PrismaClient) {
  await assert.rejects(
    db.$transaction(async (tx) => {
      const key = nationalKey("fixture");
      await tx.ptvCatalogue.upsert({
        where: { key },
        create: { key },
        update: {},
      });
      const build = await tx.ptvBuild.create({
        data: {
          catalogueKey: key,
          status: "published",
          publishedAt: new Date(),
        },
      });
      await tx.ptvCatalogue.update({
        where: { key },
        data: { currentBuildId: build.id },
      });
      for (const [id, areaType, municipalities] of [
        ["local", "Municipality", ["091"]],
        ["nation", "WholeCountry", []],
        ["unrelated", "Municipality", ["905"]],
      ] as const) {
        await tx.ptvEntity.create({
          data: {
            buildId: build.id,
            entity: "service",
            contentId: id,
            name: id,
            searchText: id,
            areaType,
            municipalities: [...municipalities],
            regions: [],
            counties: [],
            payload: {},
          },
        });
      }
      const result = await readServiceComparison(
        tx as unknown as PrismaClient,
        "fixture",
        ["KU091", "KU837"],
      );
      assert.deepEqual(result?.counts, [
        { code: "KU091", count: 2 },
        { code: "KU837", count: 1 },
      ]);
      await tx.ptvBuild.update({
        where: { id: build.id },
        data: { status: "staging" },
      });
      assert.equal(
        await readServiceComparison(tx as unknown as PrismaClient, "fixture", [
          "KU091",
          "KU837",
        ]),
        null,
      );
      throw Error("directory comparison rollback");
    }),
    /directory comparison rollback/,
  );
  const catalogue = await readComparisonLanguageCatalogue(db, "fixture");
  assert.ok(catalogue);
  for (const code of ["fi", "sv", "en", "ru", "uk", "hi", "ur"])
    assert.ok(catalogue.catalogue.some((l) => l.code === code));
  const languageRows = await readComparisonLanguageRows(
    db,
    catalogue.versionId,
    ["KU091", "KU837"],
    "2025",
    ["fi", "sv", "en", "ru", "uk"],
  );
  assert.equal(languageRows.length, 24);
  assert.ok(languageRows.every((r) => ["KU091", "KU837"].includes(r.areaCode)));
  await assert.rejects(
    readComparisonLanguageRows(
      db,
      catalogue.versionId,
      ["KU091", "KU837"],
      "2025",
      ["fi", "sv", "en", "ru", "uk", "hi"],
    ),
  );
  assert.deepEqual(
    await readComparisonLanguageRows(
      db,
      catalogue.versionId,
      ["KU091", "KU837"],
      "1900",
      ["en"],
    ),
    [],
  );
  const snapshots = await readComparison(db, "fixture", ["KU091", "KU837"]);
  assert.equal(snapshots.length, 3);
  assert.ok(
    snapshots.every((s) =>
      s.rows.every((r) => ["KU091", "KU837"].includes(r.areaCode)),
    ),
  );
  assert.equal(commonComparisonYears(snapshots, ["KU091", "KU837"]).length, 6);
  const v = await db.statisticVersion.findUniqueOrThrow({
    where: { id: snapshots[0].versionId },
  });
  try {
    await db.statisticVersion.update({
      where: { id: v.id },
      data: {
        metadata: { ...(v.metadata as object), classification: "alue_old" },
      },
    });
    await assert.rejects(
      readComparison(db, "fixture", ["KU091", "KU837"]),
      /COMPARISON_CLASSIFICATION/,
    );
  } finally {
    await db.statisticVersion.update({
      where: { id: v.id },
      data: { metadata: v.metadata as Prisma.InputJsonValue },
    });
  }
  const population = await db.statisticObservation.findFirstOrThrow({
    where: { versionId: v.id },
  });
  await assert.rejects(
    db.statisticObservation.update({
      where: {
        versionId_coordinate: {
          versionId: v.id,
          coordinate: population.coordinate,
        },
      },
      data: { value: "100.5" },
    }),
  );
  const ageId = snapshots.find((s) => s.kind === "age")!.versionId;
  const row = await db.statisticObservation.findFirstOrThrow({
    where: { versionId: ageId },
  });
  await assert.rejects(
    db.$transaction(async (tx) => {
      const updated = await tx.statisticObservation.update({
        where: {
          versionId_coordinate: {
            versionId: ageId,
            coordinate: row.coordinate,
          },
        },
        data: { value: "13.051234567891" },
      });
      assert.equal(updated.value?.toString(), "13.051234567891");
      throw Error("precision rollback");
    }),
    /precision rollback/,
  );
  const unchanged = await db.statisticObservation.findUniqueOrThrow({
    where: {
      versionId_coordinate: { versionId: ageId, coordinate: row.coordinate },
    },
  });
  assert.equal(unchanged.value?.toString(), row.value?.toString());
}
