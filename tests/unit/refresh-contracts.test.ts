import test from "node:test";
import assert from "node:assert/strict";
import snapshots from "../fixtures/refresh-contracts/fields.json";
import ptv from "../fixtures/refresh-contracts/ptv-v12.json";
import {
  fieldNames,
  fixtureText,
  statfinFixture,
  statfinContracts,
  xmlObject,
} from "../../scripts/refresh-contracts";
import {
  entities,
  decodeNationalPage,
  decodeArchivedPage,
} from "../../src/lib/ptv/national-contract";
import { parseHistory } from "../../src/lib/weather/history-parse";
import {
  plan,
  object,
  strings,
  type PopulationScope,
} from "../../src/lib/statistics/catalogue";
import { decode, orderedIndex } from "../../src/lib/statistics/jsonstat";
import {
  economyScopes,
  economyFixture,
  prepareEconomy,
} from "../../src/lib/statistics/economy";
import { originScopes, prepareOrigins } from "../../src/lib/statistics/origins";
import { originFixture } from "../../src/lib/statistics/origin-fixtures";
import {
  languageFixture,
  prepareLanguages,
} from "../../src/lib/statistics/language-import";
import {
  decodeSafety,
  safetyPlan,
} from "../../src/lib/statistics/safety-import";
import { parseSitemap } from "../../src/lib/brain/ingestion/sitemap";
import { checkRobots } from "../../src/lib/brain/ingestion/fetch";

void test("committed upstream field sets match the reviewed fixtures for every StatFin table", () => {
  for (const c of statfinContracts) {
    assert.deepEqual(
      fieldNames(statfinFixture(c.data)),
      snapshots[c.table].data,
      c.table,
    );
    if (c.metadata)
      assert.deepEqual(
        fieldNames(statfinFixture(c.metadata)),
        snapshots[c.table].metadata,
        c.table,
      );
  }
});
void test("all production StatFin parsers accept captured fixtures; missing/renamed required fields fail", async () => {
  for (const [scope, name] of [
    ["national", "population"],
    ["municipalities", "municipalities"],
    ["age", "age"],
    ["language", "language"],
  ]) {
    const spec = plan(
      statfinFixture("metadata.json"),
      scope as PopulationScope,
    );
    const data = statfinFixture(name + "-2020-2025.json");
    assert.ok(decode(data, spec.years, spec.areas, spec.measures).rows.length);
    assert.throws(() =>
      decode(
        { ...data, dimension: undefined },
        spec.years,
        spec.areas,
        spec.measures,
      ),
    );
  }
  assert.ok((await prepareLanguages(languageFixture)).rows.length);
  for (const scope of economyScopes)
    assert.ok((await prepareEconomy(economyFixture(scope), scope)).rows.length);
  for (const scope of originScopes)
    assert.ok(
      (await prepareOrigins(originFixture(scope, "2025"), scope, "2025")).rows
        .length,
    );
  for (const [scope, name] of [
    ["crime", "crime"],
    ["road-accidents", "road"],
  ] as const) {
    const data = statfinFixture("safety/" + name + ".json");
    const metadata = statfinFixture("safety/" + name + "-metadata.json");
    assert.ok(safetyPlan(metadata, scope).query.query.length);
    assert.throws(() =>
      safetyPlan({ ...metadata, variables: undefined }, scope),
    );
    const expected = Object.fromEntries(
      strings(data.id).map((id) => [
        id,
        orderedIndex(object(object(object(data.dimension)[id]).category).index),
      ]),
    );
    assert.ok(decodeSafety(data, scope, expected).rows.length);
    assert.throws(() =>
      decodeSafety({ ...data, dimension: undefined }, scope, expected),
    );
  }
});
void test("PTV v12 five search and five archive fixtures, including November pair identity", () => {
  for (const entity of entities) {
    for (const kind of ["search", "archived"] as const)
      assert.deepEqual(
        fieldNames(ptv[entity][kind]),
        snapshots.ptv[entity][kind],
      );
    const result = decodeNationalPage(entity, ptv[entity].search, 1);
    assert.equal(result.records.length, 1);
    assert.deepEqual(decodeArchivedPage(entity, ptv[entity].archived, 1).ids, [
      result.records[0].contentId,
    ]);
    assert.equal(
      decodeNationalPage(
        entity,
        { ...ptv[entity].search, extraField: "ignored" },
        1,
      ).records.length,
      1,
    );
    const bad = structuredClone(ptv[entity].search) as {
      items: Record<string, unknown>[];
    };
    delete bad.items[0][
      entity === "connection" ? "serviceChannelContentId" : "contentId"
    ];
    assert.throws(() => decodeNationalPage(entity, bad, 1));
  }
});
void test("FMI daily multipointcoverage exact five-field order and output contract", () => {
  const xml = fixtureText("fmi/history.xml");
  assert.deepEqual(fieldNames(xmlObject(xml)), snapshots.fmi);
  const chunk = parseHistory(xml, "2025-01-01", "2025-01-02");
  assert.ok(chunk.rows.length);
  assert.deepEqual(Object.keys(chunk.rows[0]).sort(), [
    "day",
    "maximum",
    "mean",
    "minimum",
    "rain",
    "snow",
    "station",
  ]);
  assert.throws(
    () =>
      parseHistory(
        xml.replace('name="tday"', 'name="renamed"'),
        "2025-01-01",
        "2025-01-02",
      ),
    /HISTORY_FIELDS/,
  );
});
void test("local-only web ingestion robots and sitemap contracts reject forbidden/changed formats", () => {
  const robots = fixtureText("refresh-contracts/robots.txt");
  assert.doesNotThrow(() =>
    checkRobots(robots, "https://www.kela.fi/benefits"),
  );
  assert.throws(() =>
    checkRobots(robots, "https://www.kela.fi/private/secret"),
  );
  const xml = fixtureText("refresh-contracts/sitemap.xml");
  assert.equal(parseSitemap(xml).entries.length, 1);
  assert.throws(() => parseSitemap(xml.replaceAll("urlset", "unknown")));
});
