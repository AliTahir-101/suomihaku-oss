import { test } from "node:test";
import assert from "node:assert/strict";
import {
  categoryCodes,
  discoveryFilters,
  discoveryWhere,
  serviceLanguageLabel,
} from "../../src/lib/ptv/discovery";
import { directoryHref } from "../../src/lib/ptv/directory-url";
void test("categories include verified descendants without prefix collisions", () => {
  assert.ok(categoryCodes("work").includes("P10.1"));
  assert.ok(categoryCodes("housing").includes("P1.1"));
  assert.ok(!categoryCodes("housing").includes("P11"));
  assert.deepEqual(categoryCodes("invented"), []);
});
void test("discovery filters validate untrusted URLs and use service languages only", () => {
  assert.deepEqual(discoveryFilters(undefined, undefined), {
    category: "",
    serviceLanguage: "",
  });
  for (const pair of [
    ["invalid", "en"],
    ["work", "nonsense"],
    [["work"], "en"],
    ["work", ["en"]],
  ])
    assert.throws(
      () => discoveryFilters(pair[0], pair[1]),
      /PTV_DISCOVERY_FILTER/,
    );
  assert.deepEqual(discoveryWhere("", "en"), [
    { payload: { path: ["serviceLanguages"], array_contains: ["en"] } },
  ]);
  assert.ok(
    !JSON.stringify(discoveryWhere("work", "en")).includes("languageVersions"),
  );
  assert.equal(serviceLanguageLabel("sgn-fi", "en"), "Finnish Sign Language");
  assert.equal(
    directoryHref("en", {
      category: "work",
      serviceLanguage: "en",
      municipality: "091",
      page: 2,
    }),
    "/en/services?category=work&serviceLanguage=en&page=2&municipality=091",
  );
});
