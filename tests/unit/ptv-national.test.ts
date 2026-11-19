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
  decodeArchivedPage,
  nationalContent,
} from "../../src/lib/ptv/national-contract";
import { channelView } from "../../src/lib/ptv/contacts";

void test("v12 archive pairs use the normalized connection identity and reject ambiguous IDs", () => {
  const connection = fixture.connection.items[0];
  const envelope = (item: unknown) => ({
    page: 1,
    pageSize: 100,
    totalItems: 1,
    totalPages: 1,
    items: [item],
  });
  const pair = normalizeEntity("connection", connection).contentId;
  assert.deepEqual(
    decodeArchivedPage(
      "connection",
      envelope({
        serviceContentId: connection.serviceContentId.toUpperCase(),
        serviceChannelContentId:
          connection.serviceChannelContentId.toUpperCase(),
      }),
      1,
    ).ids,
    [pair],
  );
  assert.deepEqual(
    decodeArchivedPage("connection", envelope({ contentId: pair }), 1).ids,
    [pair],
  );
  assert.deepEqual(
    decodeArchivedPage(
      "service",
      envelope({ contentId: fixture.service.items[0].contentId }),
      1,
    ).ids,
    [fixture.service.items[0].contentId],
  );
  for (const item of [
    {},
    { serviceContentId: connection.serviceContentId },
    {
      serviceContentId: "invalid",
      serviceChannelContentId: connection.serviceChannelContentId,
    },
    { contentId: connection.serviceContentId },
    { contentId: pair + "/extra" },
    { contentId: pair, serviceChannelContentId: "invalid" },
  ])
    assert.throws(
      () => decodeArchivedPage("connection", envelope(item), 1),
      /PTV_SCHEMA/,
    );
});

void test("new v12 fields survive normalization and contact reading; stable content hashes converge", () => {
  for (const entity of [
    "organization",
    "service-channel",
    "connection",
  ] as const) {
    const original = fixture[entity].items[0];
    const payload = {
      ...original,
      contactMethodPriority: ["PhoneNumber", "Email"],
      supportContactMethodPriority: ["Email", "PhoneNumber"],
      orderNumber: null,
      contactAddresses: {
        streetAddresses: [
          {
            municipalityCode: "091",
            streetName: { fi: "Testikatu" },
            postalCode: "00100",
          },
        ],
      },
    };
    const record = normalizeEntity(entity, payload);
    assert.deepEqual(record.payload, payload);
    assert.doesNotThrow(() => channelView(record.payload, {}, "fi"));
    assert.deepEqual(channelView({}, record.payload, "fi").addresses, [
      "Testikatu 00100",
    ]);
    assert.notEqual(nationalContent(original), nationalContent(payload));
    assert.equal(
      nationalContent(payload),
      nationalContent({ ...payload, migratedAt: "new transport time" }),
    );
    const envelope = {
      page: 1,
      pageSize: 100,
      totalItems: 1,
      totalPages: 1,
      items: [payload],
    };
    assert.equal(
      nationalPageHash(decodeNationalPage(entity, envelope, 1)),
      nationalPageHash(
        decodeNationalPage(entity, structuredClone(envelope), 1),
      ),
    );
  }
});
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

import {
  isLegacyConnectionReceipt,
  ptvReconciliationSteps,
  ptvCaptureMaxAgeMs,
  ptvArchivedGapFraction,
  ptvArchivedGapMaxRecords,
} from "../../src/lib/ptv/national-reconcile";
import { ptvInvocationOperations } from "../../src/lib/ptv/work-budget";
void test("only persisted UUID receipts qualify for legacy recovery; worker budgets stay bounded", () => {
  assert.equal(
    isLegacyConnectionReceipt("00000000-0000-4000-8000-000000000001"),
    true,
  );
  for (const value of [
    "broken",
    "",
    "00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002",
  ])
    assert.equal(isLegacyConnectionReceipt(value), false);
  assert.equal(ptvInvocationOperations, 8);
  assert.equal(ptvReconciliationSteps, 1);
  assert.equal(ptvCaptureMaxAgeMs, 14 * 86400000);
});
import {
  recoverLegacyConnections,
  type SyncState,
} from "../../src/lib/ptv/national-reconcile";
import type { PrismaClient, PtvBuild } from "@prisma/client";
void test("legacy persisted receipts recover atomically once, preserve other resources, and honor fences/caps", async () => {
  for (const marker of ["receipt", "syncState"] as const) {
    let build = {
      id: "candidate",
      entityIndex: 5,
      nextPage: 1,
      syncState: {
        phase: "verify",
        index: 4,
        epochs: { service: 7 },
        repairs: { service: 2 },
        delta: { step: "remove", page: 1, changed: false, retries: 0 },
        ...(marker === "syncState"
          ? { connectionArchives: ["00000000-0000-4000-8000-000000000001"] }
          : {}),
      },
    } as unknown as PtvBuild;
    let receipt = marker === "receipt",
      deletes = 0,
      fences = 0;
    const db = {
      $transaction: async (run: (tx: unknown) => Promise<PtvBuild>) =>
        run({
          $queryRaw: async () => [{ found: receipt }],
          ptvChange: {
            deleteMany: async ({
              where,
            }: {
              where: { buildId: string; entity: string };
            }) => {
              assert.deepEqual(where, {
                buildId: "candidate",
                entity: "connection",
              });
              deletes++;
              receipt = false;
            },
          },
          ptvBuild: {
            update: async ({ data }: { data: Partial<PtvBuild> }) =>
              (build = { ...build, ...data }),
          },
        }),
    } as unknown as PrismaClient;
    const fence = async () => {
      fences++;
    };
    await recoverLegacyConnections(db, build, fence);
    assert.equal(build.entityIndex, 4);
    assert.equal(build.nextPage, 1);
    const state = build.syncState as SyncState;
    assert.equal(state.connectionArchives, undefined);
    assert.equal(state.delta, null);
    assert.deepEqual(state.epochs, { service: 7, connection: 2 });
    assert.deepEqual(state.repairs, { service: 2, connection: 1 });
    assert.equal(state.scanOnly, true);
    await recoverLegacyConnections(db, build, fence);
    assert.equal(deletes, 1);
    assert.equal(fences, 2);
    receipt = true;
    const capped = {
      ...build,
      syncState: { ...state, repairs: { connection: 3 } },
    } as PtvBuild;
    await assert.rejects(
      recoverLegacyConnections(db, capped, fence),
      /PTV_RECONCILIATION_EXHAUSTED/,
    );
    assert.equal(deletes, 1);
    await assert.rejects(
      recoverLegacyConnections(db, build, async () => {
        throw Error("PTV_LEASE_LOST");
      }),
      /PTV_LEASE_LOST/,
    );
    assert.equal(deletes, 1);
  }
});

void test("archived gap tolerance thresholds are bounded and consistent", () => {
  assert.equal(ptvArchivedGapFraction, 0.05);
  assert.equal(ptvArchivedGapMaxRecords, 50);
  const withinTolerance = (total: number, gap: number) =>
    gap > 0 &&
    gap <= Math.min(ptvArchivedGapMaxRecords, Math.ceil(total * ptvArchivedGapFraction));
  assert.equal(withinTolerance(319, 7), true, "7 missing from 319 (2.2%) should be tolerated");
  assert.equal(withinTolerance(100, 5), true, "5 missing from 100 (5%) should be tolerated");
  assert.equal(withinTolerance(100, 6), false, "6 missing from 100 (6%) exceeds fraction");
  assert.equal(withinTolerance(1000, 50), true, "50 missing from 1000 (5%) at absolute cap");
  assert.equal(withinTolerance(1000, 51), false, "51 missing exceeds absolute cap");
  assert.equal(withinTolerance(2000, 51), false, "51 missing exceeds absolute cap regardless of fraction");
  assert.equal(withinTolerance(100, 0), false, "zero gap is not a tolerance case");
  assert.equal(withinTolerance(100, -1), false, "negative gap (more unique than expected) not tolerated");
});
