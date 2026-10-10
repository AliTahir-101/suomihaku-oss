import { coverageFor } from "../../src/lib/ptv/coverage";
import { test } from "node:test";
import assert from "node:assert/strict";
import fixture from "../fixtures/ptv/national.json";
import {
  decodeNationalPage,
  nationalPageHash,
  entities,
  nationalQuery,
  safeWebUrl,
  normalizeEntity,
} from "../../src/lib/ptv/national-contract";
import { channelView } from "../../src/lib/ptv/contacts";
void test("national PTV validates linked fixture, unfiltered fixed URLs and all language versions", () => {
  for (const e of entities)
    assert.equal(
      decodeNationalPage(e, fixture[e], 1).records.length,
      fixture[e].items.length,
    );
  const url = nationalQuery("service", 1);
  assert.equal(url.host, "api-gw.palvelutietovaranto.suomi.fi");
  assert.equal(url.searchParams.has("municipalities"), false);
  assert.equal(url.searchParams.has("languageVersions"), false);
  assert.throws(() => nationalQuery("service", 0));
  assert.throws(() =>
    decodeNationalPage("service", { ...fixture.service, totalItems: 999 }, 1),
  );
  assert.equal(
    decodeNationalPage(
      "service",
      {
        ...fixture.service,
        items: Array(3).fill(fixture.service.items[0]),
      },
      1,
    ).records.length,
    1,
  );
  assert.throws(
    () =>
      decodeNationalPage(
        "service",
        {
          ...fixture.service,
          items: [
            fixture.service.items[0],
            { ...fixture.service.items[0], publishedAt: "changed" },
            fixture.service.items[2],
          ],
        },
        1,
      ),
    /PTV_CHANGED_DURING_RUN/,
  );
  const municipality = {
    ...fixture.organization.items[0],
    organizationType: "Municipality",
    area: { areaType: "LimitedArea", municipalities: ["091"] },
  };
  assert.deepEqual(normalizeEntity("organization", municipality).regions, []);
});
void test("channel contact overrides, fallback labels and unsafe web links", () => {
  const raw = {
    serviceChannelType: "Telephone",
    languageVersions: {
      fi: {
        name: "Puhelin",
        phoneNumbers: [{ number: "111" }],
        webAddress: { url: "javascript:alert(1)" },
      },
    },
  };
  const connection = {
    languageVersions: {
      fi: {
        description: "Service-specific",
        contactPhoneNumbers: [
          { number: "222", chargeDescription: "Normal charge" },
        ],
        contactWebPages: [{ url: "https://example.org/help", name: "Help" }],
      },
    },
  };
  const v = channelView(raw, connection, "en");
  assert.equal(v.language, "fi");
  assert.equal(v.phones[0].number, "222");
  assert.equal(v.links[0].url, "https://example.org/help");
  assert.equal(channelView(raw, {}, "en").links.length, 0);
  for (const url of [
    "javascript:alert(1)",
    "data:text/html,hi",
    "https://user:password@example.org",
  ])
    assert.equal(safeWebUrl(url), null);
});

void test("municipality and regional coverage include nationwide and county services without crossing Aland", () => {
  const helsinki = JSON.stringify(coverageFor("091", "", ""));
  assert.match(helsinki, /WholeCountryExceptAland/);
  assert.match(helsinki, /"01"/);
  const aland = JSON.stringify(coverageFor("478", "", ""));
  assert.doesNotMatch(aland, /WholeCountryExceptAland/);
  assert.match(aland, /"21"/);
  const region = JSON.stringify(coverageFor("", "01", ""));
  assert.match(region, /"091"/);
  assert.match(region, /hasSome/);
  assert.deepEqual(coverageFor("", "", ""), {});
});

void test("national PTV retains source records without a published language title", () => {
  const row = normalizeEntity("service", {
    ...fixture.service.items[0],
    languageVersions: {},
  });
  assert.equal(row.name, "Source title unavailable");
  assert.deepEqual(row.payload.languageVersions, {});
});

void test("PTV stability ignores only top-level migration time and preserves publisher content", () => {
  const base = decodeNationalPage("service", fixture.service, 1);
  const moved = structuredClone(base);
  moved.records[0].payload = {
    ...moved.records[0].payload,
    migratedAt: "2026-10-10T23:59:00Z",
  };
  assert.equal(nationalPageHash(base), nationalPageHash(moved));
  for (const field of [
    "publishedAt",
    "organizationContentId",
    "languageVersions",
    "area",
  ]) {
    const changed = structuredClone(moved);
    changed.records[0].payload = {
      ...changed.records[0].payload,
      [field]: "changed",
    };
    assert.notEqual(nationalPageHash(base), nationalPageHash(changed), field);
  }
  moved.total++;
  assert.notEqual(nationalPageHash(base), nationalPageHash(moved));
});
