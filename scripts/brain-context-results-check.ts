import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
type Turn = { language: string; kind?: string; error?: string; calls?: { topic: string; year: string; detail?: string }[]; contexts?: { topic: string; context: string }[][]; result?: { sources: { period: string }[]; markdown: string } };
for (const [file, topic, count] of [
  ["brain-index-context-review", "migration-ranking", 3],
  ["brain-population-context-review", "population", 2],
] as const) {
  const turns = JSON.parse(readFileSync(`artifacts/${file}.json`, "utf8")) as Turn[];
  for (const language of ["en", "fi", "sv", "ru"]) {
    const rows = turns.filter((r) => r.language === language);
    assert.equal(rows.length, count);
    for (const [i, row] of rows.entries()) {
      assert.equal(row.kind, "answer", `${file}/${language}/${i}: ${row.error}`);
      assert.ok(row.calls?.some((c) => c.topic === topic && c.year === (i ? "2024" : "latest")), `${file}/${language}/${i}: selection`);
      assert.ok(row.result?.sources.some((s) => s.period === (i ? "2024" : "2025")), `${file}/${language}/${i}: source period`);
      assert.ok(row.contexts?.length && row.contexts.every((batch) => batch.length > 0), `${file}/${language}/${i}: context absent`);
      if (topic === "migration-ranking") {
        assert.ok(row.contexts?.every((batch) => batch.some((h) => h.topic === topic)));
        if (i === 2) assert.ok(row.calls?.some((c) => c.detail === "top:5"));
      }
    }
    if (topic === "population") assert.ok(rows[0].contexts?.some((batch) => batch.some((h) => h.context.includes("SELECT"))), `${language}: no SQL example supplied`);
  }
  console.log(`${file}: ${turns.length} answers passed context, tool-selection and source-period assertions.`);
}
