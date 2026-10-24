import test from "node:test";
import assert from "node:assert/strict";
import { sourceDateLabel } from "../../src/lib/brain/source-label";
void test("all four source panels show the fetch date separately from publisher dates", () => {
  for (const [language, fetched, updated] of [["en","Fetched","Source updated"],["fi","Haettu","Lähde päivitetty"],["sv","Hämtad","Källan uppdaterad"],["ru","Загружено","Источник обновлён"]] as const) {
    const text = sourceDateLabel({retrievedAt:"2025-01-03", sourceUpdatedAt:"2024-02-04"}, language);
    assert.ok(text.includes(fetched)); assert.ok(text.includes(updated));
    assert.ok(text.includes("2025")); assert.ok(text.includes("2024"));
    assert.equal(sourceDateLabel({retrievedAt:"invalid"}, language), "");
  }
});
