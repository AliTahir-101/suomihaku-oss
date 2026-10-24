import test from "node:test";
import assert from "node:assert/strict";
import {checkedSemanticConstraints,sameSemanticConstraints} from "../../src/lib/brain/criteria-agreement";
const c={need:"Requested housing measure",concept:"housing.rent",operation:"compare",direction:"none",areas:["KU049"],year:"2024",detail:"2",limit:5,timeComparison:"same-period",rankBy:"value"};
const plan=(criteria:unknown[])=>checkedSemanticConstraints({criteria});
void test("independent constraints reject changed measure, place, year, detail and temporal columns",()=>{
 const original=plan([c]);
 for(const change of [{concept:"housing.distribution"},{areas:["KU092"]},{year:"2025"},{detail:"3"},{timeComparison:"previous-year"},{operation:"rank"}]) assert.equal(sameSemanticConstraints(original,plan([{...c,...change}])),false,JSON.stringify(change));
 assert.throws(()=>checkedSemanticConstraints({criteria:[{...c,sql:"select"}]}),/SEMANTIC_CONSTRAINTS/);
});
void test("separate and combined comparison calls agree only when their actual coverage matches",()=>{
 assert.equal(sameSemanticConstraints(plan([c,{...c,areas:["KU092"]}]),plan([{...c,areas:["KU049","KU092"]}])),true);
 assert.equal(sameSemanticConstraints(plan([c]),plan([{...c,areas:["KU049","KU092"]}])),false);
 const weather={...c,concept:"weather.mean",detail:"",direction:"lowest"};
 assert.equal(sameSemanticConstraints(plan([{...weather,areas:["KU049","KU092"],limit:1}]),plan([{...weather,areas:["KU049","KU092"],limit:5}])),false);
});
void test("multiple guidance requirements cannot disappear into one matching tool ID",()=>{
 const guidance={...c,concept:"guidance.saved",operation:"explain",areas:[]};
 assert.equal(sameSemanticConstraints(plan([guidance,guidance]),plan([guidance])),false);
});
