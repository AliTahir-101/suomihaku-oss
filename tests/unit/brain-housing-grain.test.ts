import test from "node:test";
import assert from "node:assert/strict";
import { compileCriterion } from "../../src/lib/brain/criteria-compiler";
import type { Criterion } from "../../src/lib/brain/criteria-plan";
for(const [language,need] of Object.entries({en:"Exactly three rooms",fi:"Tasan kolme huonetta",sv:"Exakt tre rum",ru:"Ровно три комнаты"})) {
 void test(`${language}: exact three rooms cannot use the three-or-more source aggregate`,()=>{
 for(const concept of ["housing.rent","housing.distribution"]){
 const c:Criterion={needIndex:1,need,concept,operation:"compare",direction:"none",areas:["KU091"],year:"latest",detail:"3",limit:5,timeComparison:"same-period",rankBy:"value",query:"",finnishQuery:""};
 assert.deepEqual(compileCriterion(c),{reason:"not-modelled"});
 const aggregate=compileCriterion({...c,detail:"3+"}).call, exact=compileCriterion({...c,detail:"2"}).call;
 assert.ok(aggregate && "detail" in aggregate);assert.equal(aggregate.detail,"3");
 assert.ok(exact && "detail" in exact);assert.equal(exact.detail,"2");
 }
 });
}
