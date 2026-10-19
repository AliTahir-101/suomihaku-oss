import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyEvidenceReason,
  sourceFallback,
  sourceFallbackCopy,
} from "../../src/lib/brain/web-source-fallback";
import { webCopy } from "../../src/lib/brain/web-answer";
const row = {
  url: "https://poliisi.fi/en/identity-card",
  title: "ID card",
  quote: "Bring a valid identity document.",
  retrievedAt: "2026-10-17",
  sourceUpdatedAt: null,
};
void test("source-policy and failure messages preserve provenance in four languages", () => {
  for (const language of ["en", "fi", "sv", "ru"] as const) {
    for (const reason of [
      "policy",
      "generation",
      "validation",
      "passage",
      "fetch",
    ] as const) {
      const result = sourceFallback([row], language, reason);
      assert.ok(result.markdown.includes(sourceFallbackCopy[language][reason]));
      assert.ok(!result.markdown.includes(webCopy[language].empty));
      assert.equal(result.sources[0].url, row.url);
      assert.equal(result.sources[0].retrievedAt, row.retrievedAt);
      assert.equal(result.markdown.includes("> Bring"), reason === "policy");
    }
    const result = sourceFallback(
      [{ ...row, quote: null }],
      language,
      "policy",
    );
    assert.equal(result.sources.length, 1);
    assert.ok(!result.markdown.includes("> "));
    assert.equal(
      sourceFallback([], language, "passage").markdown,
      webCopy[language].empty,
    );
  }
});
void test("source fallback escapes untrusted source text", () => {
  const result = sourceFallback(
    [
      {
        ...row,
        title: "[click](https://evil.example)",
        quote: "<script>bad</script>\n# heading",
      },
    ],
    "en",
    "policy",
  );
  assert.ok(!result.markdown.includes("[click](https://evil.example)"));
  assert.ok(!result.markdown.includes("<script>"));
  assert.throws(() =>
    sourceFallback([{ ...row, url: "https://evil.example" }], "en", "policy"),
  );
});

void test("missing extraction is never misreported as a reuse restriction", () => {
  assert.equal(emptyEvidenceReason([{...row, url: "https://www.suomi.fi/kansalaiselle", quote: null}]), "passage");
  assert.equal(emptyEvidenceReason([{...row, quote: null}]), "passage");
  assert.equal(emptyEvidenceReason([row]), "policy");
  assert.equal(emptyEvidenceReason([{...row, savedState: "stale"}]), "fetch");
});
