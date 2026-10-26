import test from "node:test";
import assert from "node:assert/strict";
import {checkedPassageBundle, passageScopeSchema, passageScopeCandidates} from "../../src/lib/brain/source-passage-scope";
const candidate={url:"https://www.kela.fi/fixture",title:"Application",passages:[
  "Application\nUse the online service.",
  "Application > Without online access\nComplete and sign the application and send it by post.",
  "Employers\nSubmit the employee payroll report.",
]};
const verdict=()=>({requestedAudience:"individual",requestedTask:"procedure",requestedScope:"apply for service",sources:candidate.passages.map((_,id)=>({
  id,supportingPassage:id===2?-1:0,evidenceKind:"substantive",applicability:"direct",evidenceScope:"apply for service",
  evidenceAudience:id===2?"employer":"individual",conflict:id===2?"audience":"none",scopeMatches:id!==2,
}))});
void test("retains multiple individually checked steps without leaking another actor's instructions",()=>{
  const actual=checkedPassageBundle(verdict(),candidate);
  assert.deepEqual(actual?.passages,candidate.passages.slice(0,2));
  assert.equal(actual?.url,candidate.url);
});
void test("rejects incomplete, duplicated, out-of-range and malformed scope judgements",()=>{
  for(const edit of [
    (v:ReturnType<typeof verdict>)=>v.sources.pop(),
    (v:ReturnType<typeof verdict>)=>{v.sources[1].id=0;},
    (v:ReturnType<typeof verdict>)=>{v.sources[1].id=9;},
    (v:ReturnType<typeof verdict>)=>{v.sources[1].supportingPassage=1;},
  ]){const v=verdict();edit(v);assert.throws(()=>checkedPassageBundle(v,candidate));}
});
void test("unknown, conflicting, navigation and conditional-workflow holds remain excluded independently",()=>{
  for(const patch of [
    {applicability:"unestablished"}, {applicability:"unknown"}, {evidenceKind:"navigation"},
    {evidenceAudience:"unknown"}, {conflict:"direction"}, {scopeMatches:false},
  ]){
    const v=verdict();Object.assign(v.sources[1],patch);
    assert.deepEqual(checkedPassageBundle(v,candidate)?.passages,[candidate.passages[0]]);
  }
});
void test("full passage text is checked without preview clipping, within explicit bounds",()=>{
  const long={...candidate,passages:["Heading\n"+"a".repeat(1800)+" Condition at the end."]};
  assert.equal(passageScopeCandidates(long)[0].passages[0].text,long.passages[0]);
  assert.throws(()=>passageScopeCandidates({...candidate,passages:["a".repeat(12001)]}));
  assert.throws(()=>passageScopeSchema(7));
  assert.equal(passageScopeSchema(3).properties.sources.minItems,3);
});

void test("a conditional workflow cannot enter a procedural answer unless its applicability is direct",()=>{
 const v=verdict();v.sources[1].applicability="conditional-answer";
 assert.deepEqual(checkedPassageBundle(v,candidate)?.passages,[candidate.passages[0]]);
 v.requestedTask="conditions";
 assert.deepEqual(checkedPassageBundle(v,candidate)?.passages,candidate.passages.slice(0,2));
});
