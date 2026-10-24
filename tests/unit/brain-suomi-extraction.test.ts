import assert from "node:assert/strict";
import test from "node:test";
import { prepareSavedPage } from "../../src/lib/brain/web-cache-policy";
import { sourceRenderTranslation } from "../../src/lib/brain/source-render-actions";
import { cloudflareBrowserRead } from "../../src/lib/brain/web-browser";
const url = "https://www.suomi.fi/services/test/12345678-1234-1234-1234-123456789abc";
for (const [lang, word] of [["fi", "Ehto"], ["sv", "Villkor"], ["en", "Condition"], ["ru", "Условие"]]) {
  void test(`Suomi.fi ${lang}: full conditions retained, related previews excluded from evidence`, () => {
    const main = `${word} `.repeat(40) + "Final condition.";
    const cards = '<ul class="related-services-list"><li><h3><a href="/services/other/12345678-1234-1234-1234-123456789abc">Other service</a></h3><div>Unfinished preview...</div></li></ul>';
    const html = `<html lang="${lang}"><main><h1>Guide</h1><p>${main}</p>${cards}</main></html>`;
    const saved = prepareSavedPage({url, html, retrievedAt: new Date().toISOString()});
    assert.equal(saved.language, lang);
    assert.ok(saved.chunks.join().includes(main));
    assert.ok(!saved.chunks.join().includes("Unfinished preview"));
    assert.ok(saved.sections.some(s => s.kind === "navigation" && s.text.includes("Unfinished preview")));
    assert.throws(() => prepareSavedPage({url,html:html.replace(main, main + "..."),retrievedAt: new Date().toISOString()}), /SOURCE_INCOMPLETE/);
    assert.throws(() => prepareSavedPage({url,html:html.replace('/services/other/', 'https://evil.example/services/other/'),retrievedAt: new Date().toISOString()}), /SOURCE_NAVIGATION_LAYOUT/);
    assert.equal(sourceRenderTranslation(url, html), `https://www.suomi.fi/api/translations/${lang}`);
  });
}
void test("render actions are host-scoped and cannot interpolate source text", () => {
  assert.equal(sourceRenderTranslation("https://www.kela.fi/kela-card", ""), null);
  assert.throws(() => sourceRenderTranslation(url, '<html lang="evil">'), /WEB_RENDER_LANGUAGE/);
});
void test("Suomi.fi rendering allows only the public language dictionary and enforces robots before spending", async () => {
  let spent = 0, browserCalls = 0;
  for (const disallow of [false,true]) {
    const fake = (async (input, init) => {
      const target=String(input);
      if(target.endsWith('/robots.txt')) return new Response(`User-agent: *\n${disallow ? 'Disallow: /api/' : 'Allow: /'}`);
      if(target===url) return new Response('<html lang="en"><main>Public source</main></html>',{headers:{'content-type':'text/html'}});
      browserCalls++;
      const body=JSON.parse(String(init?.body));
      const allows=(u:string)=>body.allowRequestPattern.some((p:string)=>new RegExp(p).test(u));
      assert.ok(allows('https://www.suomi.fi/api/translations/en'));
      for(const bad of ['https://www.suomi.fi/api/translations/en?private=1','https://www.suomi.fi/api/translations/fi','https://www.suomi.fi/api/account','https://evil.example/api/translations/en']) assert.ok(!allows(bad));
      return Response.json({success:true,result:'<main>Rendered</main>',meta:{finalUrl:url,status:200}});
    }) as typeof fetch;
    const work=cloudflareBrowserRead(url,'a'.repeat(32),'fixture',new AbortController().signal,async()=>{spent++;},fake);
    if(disallow) await assert.rejects(work,/WEB_ROBOTS_DISALLOWED/);else await work;
  }
  assert.equal(spent,1);assert.equal(browserCalls,1);
});
