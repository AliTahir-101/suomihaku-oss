import test from "node:test";
import assert from "node:assert/strict";
import {
  prepareSavedPage,
  currentExtraction,
  sourceFingerprint,
  savedHtml,
  savedFresh,
  savedUsable,
  cachePermitted,
} from "../../src/lib/brain/web-cache-policy";
const text =
  "The Kela card is a health insurance card. You can find official guidance about the card on the public Kela website. Read the full instructions and check which conditions apply to your situation.";
const page = {
  url: "https://www.kela.fi/kela-card",
  html: `<html lang="en"><main><h1>Kela card</h1><p>${text}</p></main></html>`,
  retrievedAt: "2026-10-18",
};
void test("source chunks preserve text, language, stable fingerprint and safe reconstruction", () => {
  const p = prepareSavedPage(page);
  assert.equal(p.language, "en");
  assert.ok(p.chunks[0].includes(text));
  assert.equal(
    p.fingerprint,
    prepareSavedPage({ ...page, retrievedAt: "2026-10-19" }).fingerprint,
  );
  assert.notEqual(
    p.fingerprint,
    prepareSavedPage({
      ...page,
      html: page.html.replace("insurance", "reimbursement"),
    }).fingerprint,
  );
  assert.ok(
    savedHtml([{ heading: "<script>", text: "<img src=x>" }]).includes(
      "&lt;script&gt;",
    ),
  );
});
void test("challenge, truncated text and unapproved reuse never become searchable evidence", () => {
  for (const html of [
    "<main><p>Just a moment, verify you are human.</p></main>",
    page.html.replace(text, text + " ..."),
  ])
    assert.throws(() => prepareSavedPage({ ...page, html }), /INCOMPLETE/);
  for (const url of [
    "https://yle.fi/a/123",
    "https://poliisi.fi/en/identity-card",
    "https://evil.example/test",
  ])
    assert.equal(cachePermitted(url), false);
});
void test("refresh due dates do not expire valid saved snapshots", () => {
  const now = Date.parse("2026-10-18T12:00:00Z");
  assert.equal(savedFresh(new Date(now - 25 * 3600000), true, now), false);
  assert.equal(savedFresh(new Date(now - 23 * 3600000), true, now), true);
  assert.equal(savedUsable(new Date(now - 90 * 86400000), now), true);
  assert.equal(savedUsable(new Date("invalid"), now), false);
  assert.equal(savedUsable(new Date(now + 86400000), now), false);
});
void test("navigation provenance survives storage but is excluded from reconstructed answer evidence", () => {
  const prepared = prepareSavedPage({...page, html: page.html.replace('</main>', '<h2>Related pages</h2><ul><li><a href="/next">Elsewhere</a></li></ul></main>')});
  assert.ok(prepared.sections.some(s => s.kind === 'navigation'));
  assert.ok(!savedHtml(prepared.sections).includes('Elsewhere'));
  assert.ok(!prepared.chunks.join('\n').includes('Elsewhere'));
  assert.ok(currentExtraction(prepared.fingerprint, prepared.sections));
  const changed = prepared.sections.map(s => ({...s, kind: 'content' as const}));
  assert.equal(currentExtraction(prepared.fingerprint, changed), false);
  const legacy = [{heading:'Guide',text}];
  assert.ok(currentExtraction(sourceFingerprint(legacy),legacy));
  assert.throws(()=>prepareSavedPage({...page,html:`<main><ul><li><a href="/guide">${text}</a></li></ul></main>`}), /INCOMPLETE/);
});

void test("a last-good snapshot is served without fetching and corruption is not reused", async () => {
  const { savedWebDependencies } = await import("../../src/lib/brain/web-cache");
  const prepared = prepareSavedPage(page);
  const fetchedAt = new Date("2025-01-03T00:00:00Z");
  const saved = { ...prepared, url: page.url, title: "Public guide", space: "fixture", fetchedAt, checkedAt: fetchedAt, retryAt: fetchedAt };
  let fetches = 0;
  const deps = { search: async () => [], reserve: async () => {}, read: async () => { fetches++; throw Error("NETWORK_FORBIDDEN"); } };
  const result = await savedWebDependencies(deps, {page: async () => saved}).read(page.url, AbortSignal.timeout(1000));
  assert.equal(fetches, 0);
  assert.equal(result.savedState, "snapshot");
  assert.equal(result.retrievedAt, fetchedAt.toISOString());
  assert.ok(result.html.includes(text));
  await assert.rejects(() => savedWebDependencies(deps, {page: async () => ({...saved, fingerprint: "corrupt"})}).read(page.url, AbortSignal.timeout(1000)), /NETWORK_FORBIDDEN/);
  assert.equal(fetches, 1);
});
