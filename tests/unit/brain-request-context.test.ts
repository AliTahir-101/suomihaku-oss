import test from "node:test";
import assert from "node:assert/strict";
import {checkedRequestContext,resolveRequestContext,anchoredPlaceCandidates} from "../../src/lib/brain/request-context";
void test("retained constraints must quote real user history exactly",()=>{
 for(const [prior,current] of [["Helsinki in 2024","Use the mean"],["Helsinki vuonna 2024","Käytä keskiarvoa"],["Helsingfors år 2024","Använd medelvärdet"],["Хельсинки за 2024 год","Используй среднее"]]){
  const value={currentRequest:current,retained:[{constraint:"Year",turn:0,quote:"2024"}]};
  assert.deepEqual(checkedRequestContext(value,[prior],current),value);
  for(const patch of [{quote:"2025"},{turn:1},{quote:""}])assert.throws(()=>checkedRequestContext({...value,retained:[{...value.retained[0],...patch}]},[prior],current),/REQUEST_CONTEXT_ANCHOR/);
 }
});
void test("context resolution sees user requests, never a proposed answer or plan",async()=>{
 const result=await resolveRequestContext(["Compare temperature in Oulu in 2023"],"Use its annual mean instead",AbortSignal.timeout(1000),true,async(_system,messages)=>{
  const input=JSON.parse(messages[0].content);assert.equal(input.proposedPlan,undefined);
  assert.deepEqual(input.earlier,[{turn:0,text:"Compare temperature in Oulu in 2023"}]);
  return {currentRequest:"Annual mean temperature for Oulu in 2023",retained:[{constraint:"Place and year",turn:0,quote:"Oulu in 2023"}]};
 });
 assert.equal(result.retained[0].quote,"Oulu in 2023");
});

void test("a replacement place cannot carry an unanchored old place into the executable schema",()=>{
 for(const [oldName,newName] of [["Turku","Oulu"],["Turussa","Oulussa"],["Åbo","Uleåborg"],["Турку","Оулу"]]){
  const prior=oldName+" 2023", current=newName;
  const context=checkedRequestContext({currentRequest:current,retained:[{constraint:"period",turn:0,quote:"2023"}]},[prior],current);
  assert.deepEqual(anchoredPlaceCandidates(["KU564"],["KU564","KU853"],context),["KU564"]);
  const comparison=checkedRequestContext({...context,retained:[...context.retained,{constraint:"comparison place",turn:0,quote:oldName}]},[prior],current);
  assert.deepEqual(anchoredPlaceCandidates(["KU564"],["KU564","KU853"],comparison),["KU564","KU853"]);
  assert.deepEqual(anchoredPlaceCandidates([],["KU853"],comparison),["KU853"]);
 }
});
void test("resolved prose and previous-plan candidates alone cannot authorize old places",()=>{
 assert.deepEqual(anchoredPlaceCandidates([], ["KU853"], {currentRequest:"Turku",retained:[]}),[]);
});
