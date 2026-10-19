import test from "node:test";
import assert from "node:assert/strict";
import type { Client } from "pg";
import {
  compilePublicStatistics,
  readPublicStatistics,
  readPublicServiceContacts,
  publicDatasets,
} from "../../src/lib/brain/public-read";
import {
  checkPublicAudit,
  publicDatasetContext,
} from "../../src/lib/brain/public-audit";
import audit from "../../src/lib/brain/public-data-audit.json";
const plan = {
  dataset: "languages-municipalities-2026",
  areas: ["KU179"],
  periods: ["2025"],
  measures: ["vaerak-vaesto"],
  languages: ["fi"],
  countries: ["SSS"],
  ages: ["SSS"],
};
const fake = (rows: unknown[]) =>
  ({ query: async () => ({ rows }) }) as unknown as Pick<Client, "query">;
void test("all schema fields are audited; public descriptions are available in all four language contexts", () => {
  assert.deepEqual(checkPublicAudit(), {
    tables: 28,
    fields: 226,
    datasets: 28,
  });
  for (const dataset of Object.keys(publicDatasets))
    for (const language of ["en", "fi", "sv", "ru"] as const) {
      const c = publicDatasetContext(dataset, language);
      assert.ok(c.notice && c.source && c.description);
      assert.ok(["catalogue-only", "local-review"].includes(c.chatStatus));
    }
  for (const name of [
    "User",
    "Account",
    "Session",
    "VerificationToken",
    "CapturedEmail",
    "AuditEvent",
  ] as const) {
    assert.equal(audit.tables[name].view, null);
    assert.ok(
      Object.values(audit.tables[name].columns).every((v) => v === "excluded"),
    );
  }
  assert.throws(() => publicDatasetContext("User", "en"));
});
void test("public query compiler requires all dimensions, exact approved dataset and SQL-level bounds", () => {
  const p = compilePublicStatistics(plan);
  assert.match(p.text, /LIMIT 129$/);
  assert.ok(!p.text.includes(plan.dataset));
  assert.equal(p.values[0], plan.dataset);
  for (const bad of [
    { ...plan, dataset: "User" },
    { ...plan, dataset: "future-unreviewed" },
    { ...plan, sql: "SELECT * FROM User" },
    { ...plan, areas: ["'; DROP TABLE User;--"] },
    { ...plan, languages: [] },
    { ...plan, periods: ["latest"] },
    { ...plan, ages: undefined },
  ])
    assert.throws(() => compilePublicStatistics(bad));
});
void test("read overflow is disclosed and nulls remain null", async () => {
  const result = await readPublicStatistics(
    fake(
      Array.from({ length: 129 }, () => ({
        value: null,
        status: "suppressed",
      })),
    ),
    plan,
  );
  assert.equal(result.rows.length, 128);
  assert.equal(result.truncated, true);
  assert.equal(result.rows[0].value, null);
});
void test("public contacts retain localized phones, emails, address and separate hours with bounded expansion", async () => {
  const id = "00000000-0000-4000-8000-000000000001";
  for (const language of ["en", "fi", "sv", "ru"] as const) {
    const rows = Array.from({ length: 6 }, () => ({
      requested_service: id,
      channel_id: id,
      snapshot_published_at: "2026-10-16",
      connection: {
        languageVersions: { [language]: { contactEmails: [] } },
        serviceHours: { hours: [] },
      },
      channel: {
        serviceChannelType: "Phone",
        serviceLanguages: [language],
        publishedAt: "2026-10-15",
        languageVersions: {
          [language]: {
            name: "Public service",
            contactPhoneNumbers: [{ dialCode: "+358", number: "123456" }],
            contactEmails: [{ value: "service@example.fi" }],
          },
        },
        serviceHours: { hours: [{ day: "Monday" }] },
        location: {
          streetAddresses: [
            {
              streetName: { fi: "Katu" },
              addressDetail: "1",
              postalCode: "00100",
            },
          ],
        },
      },
    }));
    const result = await readPublicServiceContacts(fake(rows), [id], language);
    assert.equal(result[0].truncated, true);
    assert.equal(result[0].channels.length, 5);
    const c = result[0].channels[0];
    assert.equal(c.language, language);
    assert.equal(c.phones[0].number, "+358 123456");
    assert.deepEqual(c.emails, [{ value: "service@example.fi" }]);
    assert.ok(c.addresses[0].includes("00100"));
    assert.notDeepEqual(c.channelHours, c.connectionHours);
    assert.equal(c.sourceUpdatedAt, "2026-10-15");
  }
  await assert.rejects(
    readPublicServiceContacts(fake([]), ["not-an-id"], "en"),
  );
});
