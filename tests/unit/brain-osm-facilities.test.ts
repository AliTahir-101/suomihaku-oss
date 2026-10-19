import { test } from "node:test";
import assert from "node:assert/strict";
import {
  facilityQuery,
  facilityInventory,
  facilitySelection,
} from "../../src/lib/brain/osm-facilities";
const area = { type: "area", id: 360000001 };
void test("bounded queries use validated municipality codes and tag mappings", () => {
  for (const municipality of ["Jyväskylä", "Helsingfors", "KU837", "Turku"]) {
    const q = facilityQuery({ municipality, category: "hospital" });
    assert.match(q, /timeout:12/);
    assert.match(q, /out center tags 501/);
    assert.match(q, /amenity"="hospital/);
  }
  assert.throws(() =>
    facilityQuery({ municipality: '";out;', category: "hospital" }),
  );
  assert.throws(() =>
    facilitySelection({
      municipality: "Helsinki",
      category: 'hospital"];out;',
    }),
  );
});
void test("missing boundary or incomplete provider output never becomes zero", () => {
  assert.throws(() => facilityInventory({ elements: [] }));
  assert.throws(() =>
    facilityInventory({ elements: [area], remark: "runtime error: timeout" }),
  );
  assert.equal(facilityInventory({ elements: [area] }).mappedObjects, 0);
});
void test("unknown ownership and object duplicate limitations are retained", () => {
  const node = {
    type: "node",
    id: 1,
    tags: { name: "A", "operator:type": "public" },
  };
  const result = facilityInventory({
    elements: [
      area,
      node,
      node,
      { type: "way", id: 2, tags: { name: "A" } },
      { type: "node", id: 3, tags: { "operator:type": "private" } },
    ],
  });
  assert.equal(result.mappedObjects, 3);
  assert.equal(result.public, 1);
  assert.equal(result.private, 1);
  assert.equal(result.unknown, 1);
  assert.match(result.coverage, /duplicates may remain/);
});
void test("overflow is explicit and examples bounded", () => {
  const r = facilityInventory({
    elements: [
      area,
      ...Array.from({ length: 501 }, (_, i) => ({ type: "node", id: i + 1 })),
    ],
  });
  assert.equal(r.truncated, true);
  assert.equal(r.mappedObjects, 500);
  assert.equal(r.sites.length, 20);
});

void test("mapped evidence is community context and only permits OSM object citations", async () => {
  const { evidencePackets } =
    await import("../../src/lib/brain/evidence-answer");
  const { safeSource } = await import("../../src/lib/brain/chat-sources");
  assert.equal(safeSource("https://www.openstreetmap.org/way/123"), true);
  assert.equal(
    safeSource("https://www.openstreetmap.org/way/123?redirect=evil"),
    false,
  );
  assert.equal(
    safeSource("https://www.openstreetmap.org.evil.example/way/123"),
    false,
  );
  const packet = evidencePackets(
    [
      {
        mappedCoverage: true,
        markdown: "Mapped objects, incomplete coverage",
        sources: [
          {
            url: "https://www.openstreetmap.org/copyright",
            period: "unknown",
            version: "test",
            retrievedAt: "2026-10-18T00:00:00Z",
          },
        ],
      },
    ],
    [],
  );
  assert.equal(packet[0].kind, "context");
});
