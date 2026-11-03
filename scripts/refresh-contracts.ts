import { readFileSync } from "node:fs";
import { XMLParser } from "fast-xml-parser";
import { parseStatFin } from "../src/lib/statistics/parse";

export const statfinContracts = [
  {
    table: "11ra",
    family: "vaerak",
    metadata: "metadata.json",
    data: "population-2020-2025.json",
  },
  {
    table: "11rm",
    family: "vaerak",
    metadata: "languages/metadata.json",
    data: "languages/2025.json",
  },
  {
    table: "11a9",
    family: "muutl",
    metadata: "origins/arrivals-metadata.json",
    data: "origins/arrivals-2025.json",
  },
  {
    table: "11rp",
    family: "vaerak",
    metadata: "origins/birth-regions-metadata.json",
    data: "origins/birth-regions-2025.json",
  },
  {
    table: "11rq",
    family: "vaerak",
    metadata: "origins/birth-municipalities-metadata.json",
    data: "origins/birth-municipalities-2025.json",
  },
  {
    table: "115x",
    family: "tyokay",
    metadata: "economy/115x-metadata.json",
    data: "economy/115x-data.json",
  },
  {
    table: "15fa",
    family: "asvu",
    metadata: "economy/15fa-metadata.json",
    data: "economy/15fa-data.json",
  },
  {
    table: "15fc",
    family: "asvu",
    metadata: "economy/15fc-metadata.json",
    data: "economy/15fc-data.json",
  },
  { table: "13h4", family: "rpk", metadata: null, data: "safety/crime.json" },
  { table: "12qh", family: "ton", metadata: null, data: "safety/road.json" },
] as const;
export const statfinUrl = (c: (typeof statfinContracts)[number]) =>
  `https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/${c.family}/${c.table}.px`;
export const fixtureText = (path: string) =>
  readFileSync(
    new URL("../tests/fixtures/" + path, import.meta.url),
    "utf8",
  ).replace(/^\uFEFF/, "");
export const statfinFixture = (path: string) =>
  parseStatFin(fixtureText("statfin/" + path)) as Record<string, unknown>;
export const xmlObject = (xml: string): unknown =>
  new XMLParser({
    removeNSPrefix: true,
    ignoreAttributes: false,
    parseTagValue: false,
  }).parse(xml);

/** Field paths only, never response values. Dynamic category/language keys are
 * normalized so the tiny live slice can be compared with full fixture cubes. */
export function fieldNames(value: unknown) {
  const fields = new Set<string>();
  function walk(node: unknown, path: string, depth: number) {
    if (depth > 40) throw Error("CONTRACT_DEPTH");
    if (Array.isArray(node)) {
      for (const item of node) walk(item, path + "[]", depth + 1);
      return;
    }
    if (!node || typeof node !== "object") return;
    const dictionary =
      /(?:^|\.)(dimension|index|label|unit|value|status|languageVersions)$/.test(
        path,
      );
    for (const [key, child] of Object.entries(node)) {
      // Never print unknown field names: only fixture-approved names are emitted
      // by the live script; additions are counted, not echoed.
      const name = dictionary ? "*" : key;
      const next = path ? path + "." + name : name;
      fields.add(next);
      walk(child, next, depth + 1);
    }
  }
  walk(value, "", 0);
  return [...fields].sort();
}
export function fieldDiff(expected: string[], actual: string[]) {
  return {
    missing: expected.filter((f) => !actual.includes(f)),
    addedCount: actual.filter((f) => !expected.includes(f)).length,
  };
}
