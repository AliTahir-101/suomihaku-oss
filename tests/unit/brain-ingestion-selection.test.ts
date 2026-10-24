import assert from 'node:assert/strict';
import test from 'node:test';
import {classifyPage,reportedPageUpdate,compareSourceFreshness} from '../../src/lib/brain/ingestion/selection';
for(const [route,lang] of [['kansalaiselle','fi'],['medborgare','sv'],['citizen','en'],['citizen','ru']]) {
 void test(`selection and freshness ${lang}`,()=>{
  assert.equal(classifyPage(`https://www.suomi.fi/${route}/guidance`).outcome,'collect');
  assert.equal(classifyPage('https://www.suomi.fi/services/servicepoint/a/id').outcome,'review');
  const d=reportedPageUpdate(`<html lang="${lang}"><head><meta property="article:modified_time" content="2026-01-01"></head><body>2026-06-01</body></html>`,new Date('2026-07-01'));
  assert.equal(d?.toISOString(),'2026-01-01T00:00:00.000Z');
  assert.equal(compareSourceFreshness(d,new Date('2025-01-01')),'newer');
  assert.equal(compareSourceFreshness(d,null),'unknown');
 });
}
void test('unknown, future and contradictory dates never certify freshness',()=>{
 const now=new Date('2026-07-01');
 assert.equal(reportedPageUpdate('<p>Updated today 2026-06-30</p>',now),null);
 assert.equal(reportedPageUpdate('<meta property="article:modified_time" content="2027-01-01">',now),null);
 assert.equal(reportedPageUpdate('<meta property="article:modified_time" content="2026-01-01"><meta name="dateModified" content="2026-02-01">',now),null);
 assert.equal(classifyPage('https://www.suomi.fi/unknown/page').outcome,'review');
 assert.equal(classifyPage('https://www.kela.fi/benefits').outcome,'collect');
});
