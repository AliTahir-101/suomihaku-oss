import test from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import {
  describeSchema,
  refreshCatalogue,
} from "../../src/lib/brain/database-catalogue";
void test("catalogue covers schema without duplicating refreshes", () => {
  const entries = describeSchema(Prisma.dmmf.datamodel.models);
  assert.deepEqual(entries.filter((e) => !e.column).map((e) => e.table).sort(), Prisma.dmmf.datamodel.models.map((m) => m.name).sort());
  assert.equal(entries.filter((e) => e.column).length, Prisma.dmmf.datamodel.models.reduce((n, m) => n + m.fields.length, 0));
  const first = refreshCatalogue(null, entries, "refresh");
  const repeat = refreshCatalogue(first.snapshot, entries, "refresh");
  assert.equal(repeat.changes.added, 0);
  assert.equal(repeat.changes.changed, 0);
  assert.equal(repeat.changes.removed, 0);
  assert.deepEqual(repeat.snapshot, first.snapshot);
  assert.deepEqual(
    refreshCatalogue(first.snapshot, entries, "rebuild").snapshot,
    first.snapshot,
  );
  assert.equal(new Set(entries.map((e) => e.id)).size, entries.length);
});
void test("private tables and unmapped fields cannot become retrieval context", () => {
  const entries = describeSchema(Prisma.dmmf.datamodel.models);
  assert.ok(entries.some((e) => e.eligible));
  assert.ok(
    entries.filter((e) => e.access !== "public").every((e) => !e.eligible),
  );
  assert.ok(entries.filter((e) => e.eligible).every((e) => e.source && e.tool));
  const extra = describeSchema([
    {
      name: "NewPrivateTable",
      fields: [
        {
          name: "token",
          type: "String",
          kind: "scalar",
          isList: false,
          isRequired: true,
        },
      ],
    },
  ]);
  assert.ok(extra.every((e) => !e.eligible && e.access === "unreviewed"));
});
void test("new and changed columns are detected; disappeared entries are removed", () => {
  const original = Prisma.dmmf.datamodel.models;
  const first = describeSchema(original);
  const changed = original.map((m) =>
    m.name !== "StatisticObservation"
      ? m
      : {
          ...m,
          fields: [
            ...m.fields.map((f) =>
              f.name === "value" ? { ...f, type: "String" } : f,
            ),
            {
              name: "newValue",
              type: "String",
              kind: "scalar",
              isList: false,
              isRequired: true,
            },
          ],
        },
  );
  const next = describeSchema(changed);
  assert.equal(
    next.find(
      (e) => e.table === "StatisticObservation" && e.column === "newValue",
    )?.eligible,
    false,
  );
  assert.equal(
    next.find((e) => e.table === "StatisticObservation" && e.column === "value")
      ?.eligible,
    false,
  );
  const result = refreshCatalogue(
    { version: 1, entries: first },
    next,
    "refresh",
  );
  assert.equal(result.changes.added, 1);
  assert.equal(result.changes.changed, 1);
  assert.equal(
    refreshCatalogue(result.snapshot, first, "refresh").changes.removed,
    1,
  );
});

void test("ingestion decisions and PTV search storage are documented but never generic SQL context", () => {
  const entries = describeSchema(Prisma.dmmf.datamodel.models);
  for (const table of ["BrainIngestDecision", "BrainPtvDocument", "BrainPtvChunk"]) {
    const rows = entries.filter((e) => e.table === table);
    assert.ok(rows.length > 1);
    assert.ok(rows.every((e) => e.access === "operational" && !e.eligible && !e.readView && !e.tool));
    assert.ok(rows.every((e) => !e.description.includes("requires review")));
  }
});
