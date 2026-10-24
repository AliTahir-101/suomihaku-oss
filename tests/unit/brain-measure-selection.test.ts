import test from "node:test";
import assert from "node:assert/strict";
import { shortlistMeasures, checkMeasureSelection, MeasureClarification, measureClarificationText } from "../../src/lib/brain/measure-selection";
import { semanticCatalogueVersion } from "../../src/lib/brain/semantic-catalogue";
import type { Criterion, CriteriaPlan } from "../../src/lib/brain/criteria-plan";
const criterion=(concept:string):Criterion=>({needIndex:1,need:"requested measure",concept,operation:"compare",direction:"none",areas:["KU853"],year:"latest",detail:"2",limit:5,timeComparison:"same-period",rankBy:"value",query:"",finnishQuery:""});
void test("reviewed terminology distinguishes incompatible rent measures in four languages",()=>{
  for(const q of ["Compare two-room rent per square metre in Turku","Vertaa kaksioiden neliövuokria Turussa","Jämför hyran per kvadratmeter i Åbo","Сравните аренду за квадратный метр в Турку"]){
    const result=shortlistMeasures(q);assert.ok(result.ids.includes("housing.rent"),q);
    assert.ok(!result.ids.includes("housing.distribution"),q);
    assert.throws(()=>checkMeasureSelection(criterion("housing.distribution"),result),/MEASURE_OUTSIDE_SHORTLIST/);
  }
  for(const q of ["median monthly rent for two rooms","kaksioiden vuokrien mediaani","medianhyra för två rum","медианная арендная плата за две комнаты"]){
    const result=shortlistMeasures(q);assert.ok(result.ids.includes("housing.distribution"),q);
    assert.ok(!result.ids.includes("housing.rent"),q);
  }
});
void test("broad measures ask rather than silently substituting units or statistics",()=>{
  for(const q of ["rent in Turku","vuokra Turussa","hyra i Åbo","аренда в Турку"]){
    const result=shortlistMeasures(q);
    assert.throws(()=>checkMeasureSelection(criterion("housing.rent"),result),MeasureClarification);
    assert.doesNotThrow(()=>checkMeasureSelection(criterion("guidance.saved"),result));
  }
  for(const language of ["en","fi","sv","ru"] as const){
    const copy=measureClarificationText(["housing.rent","housing.distribution"],language);
    assert.ok(copy.includes("EUR/m2/month")&&copy.includes("EUR/month"));
  }
});
void test("named-place and year follow-ups retain prior candidates; explicit subjects replace them",()=>{
  const previous:CriteriaPlan={version:semanticCatalogueVersion,goal:"compare rent",criteria:[criterion("housing.rent")]};
  assert.ok(shortlistMeasures("Only Oulu in 2024",previous).ids.includes("housing.rent"));
  const changed=shortlistMeasures("Compare frost days instead",previous);
  assert.ok(changed.ids.includes("weather.frost"));assert.ok(!changed.ids.includes("housing.rent"));
  assert.ok(shortlistMeasures("Now Oulu",undefined,["population in Turku"]).ids.includes("population.total"));
});
void test("unsupported concepts and procedural guidance remain explicit without guessed measures",()=>{
  assert.ok(shortlistMeasures("Can I find a job?").ids.includes("jobs.prospects"));
  assert.ok(shortlistMeasures("sunshine hours").ids.includes("weather.sunshine"));
  const result=shortlistMeasures("How do I apply for a study permit?");
  assert.deepEqual(result.ids,["guidance.saved"]);
  assert.throws(()=>checkMeasureSelection(criterion("population.total"),result),/OUTSIDE_SHORTLIST/);
  assert.doesNotThrow(()=>checkMeasureSelection(criterion("unmapped"),result));
});

void test("inflected terminology and separated statistic qualifiers stay measure-specific",()=>{
  for(const q of ["vuokrien vertailu", "kuukausivuokrat"]){
    assert.throws(()=>checkMeasureSelection(criterion("housing.rent"),shortlistMeasures(q)),MeasureClarification);
  }
  for(const q of ["kuukausivuokran mediaania", "vuokrien julkaistu mediaani", "медианную месячную аренду", "аренды медианное значение"]){
    const result=shortlistMeasures(q);
    assert.ok(result.ids.includes("housing.distribution"),q);
    assert.ok(!result.ids.includes("housing.rent"),q);
    assert.equal(result.ambiguous.length,0,q);
  }
  assert.ok(shortlistMeasures("keskineliövuokria").ids.includes("housing.rent"));
  for(const q of ["mediaanipalkka", "медианная зарплата"])
    assert.ok(!shortlistMeasures(q).ids.includes("housing.distribution"),q);
});

void test("contextual statistic qualifiers resolve within the prior family in every language",()=>{
  const previous:CriteriaPlan={version:semanticCatalogueVersion,goal:"temperature",criteria:[criterion("weather.minimum")]};
  for(const q of ["Use the annual mean instead", "Käytä sen sijaan vuosikeskiarvoa", "Använd årsmedelvärdet i stället", "Используй среднегодовое значение вместо этого"]){
    const selected=shortlistMeasures(q,previous);
    assert.ok(selected.ids.includes("weather.mean"),q);
    assert.ok(!selected.ids.includes("weather.minimum"),q);
    assert.equal(selected.ambiguous.length,0,q);
  }
  assert.ok(!shortlistMeasures("What is the mean salary?").ids.includes("weather.mean"));
  assert.ok(!shortlistMeasures("median salary").ids.includes("housing.distribution"));
  assert.ok(shortlistMeasures("Jämför soltimmar").ids.includes("weather.sunshine"));
  assert.ok(shortlistMeasures("среднегодовая температура").ids.includes("weather.mean"));
});

void test("previous residence terminology retrieves migration without substituting population",()=>{
 for(const q of ["previous countries of residence","aiemmat lähtömaat","tidigare bosättningsländer","из предыдущих стран проживания"]){const s=shortlistMeasures(q);assert.ok(s.ids.includes("migration.origins"),q);assert.ok(!s.ids.includes("population.total"),q);}
});
void test("generic family follow-ups retain one prior measure but explicit changes replace it",()=>{
 const prior:CriteriaPlan={version:semanticCatalogueVersion,goal:"rent",criteria:[criterion("housing.rent")]};
 for(const q of ["Change rooms and keep the rent guidance","Vaihda huoneita ja säilytä vuokraohjeet","Byt rum och behåll hyresanvisningarna","Измени число комнат и сохрани советы об аренде"]){const s=shortlistMeasures(q,prior);assert.deepEqual(s.ambiguous,[]);assert.ok(s.ids.includes("housing.rent"));assert.ok(!s.ids.includes("housing.distribution"));}
 assert.ok(shortlistMeasures("use median monthly rent",prior).ids.includes("housing.distribution"));
 assert.ok(shortlistMeasures("rent").ambiguous.length);
 const mixed={...prior,criteria:[criterion("housing.rent"),criterion("housing.distribution")]};assert.ok(shortlistMeasures("rent",mixed).ambiguous.length);
});

void test("Finnish residence terminology supports grammatical case without treating nationality as migration",()=>{
 for(const phrase of ["aiempaa asuinmaata","aiemmista asuinmaista","entisestä asuinmaasta","entiset asuinmaat"]){assert.ok(shortlistMeasures(phrase).ids.includes("migration.origins"),phrase);}
 for(const phrase of ["kansalaisuus","kotimaa"]){assert.ok(!shortlistMeasures(phrase).ids.includes("migration.origins"),phrase);}
});
