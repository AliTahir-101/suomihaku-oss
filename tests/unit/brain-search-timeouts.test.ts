import test from 'node:test';
import assert from 'node:assert/strict';
import {searchTimeouts,remainingSearchTime,questionDeliveryMs,deliveryFromHeader} from '../../src/lib/brain/search-timeouts';
import {searchSettings,defaultSettings} from '../../src/lib/brain/chat-limits';
void test('whole-question default is two minutes; configured deadline does not widen per-tool budgets',()=>{
 for(const APP_ENV of ['local','production']) for(const BRAIN_CHAT_PROVIDER of ['ollama','cloudflare']) for(const admin of [true,false]) for(const seconds of [30,120,300]) {
  const time=searchTimeouts({APP_ENV,BRAIN_CHAT_PROVIDER},admin,seconds);
  assert.equal(time.deliveryMs,seconds*1000);assert.equal(time.processingMs,seconds*1000-5000);
  assert.equal(time.retrievalMs,APP_ENV==='local'&&BRAIN_CHAT_PROVIDER==='ollama'&&admin?30000:10000);
 }
 assert.equal(searchTimeouts({},false).deliveryMs,120000);
});
void test('legacy settings keep the monthly cap and get a default deadline; invalid admin values fail closed',()=>{
 const legacy={live:false,daily:32,monthly:200,dailyBudgetCents:25,dailyStopCents:25};
 // Removed daily/money caps in stored settings are dropped; the monthly cap stays.
 assert.deepEqual(searchSettings(legacy),{live:false,monthly:200,maxQuestionSeconds:120});
 for(const value of [0,29,301,120.5,'120',null,NaN,Infinity]) {
  assert.throws(()=>questionDeliveryMs(value));assert.throws(()=>searchSettings({...defaultSettings,maxQuestionSeconds:value}));
 }
});
void test('admission and header delivery cannot renew the deadline',()=>{
 assert.equal(remainingSearchTime(115000,1000,6000),110000);
 assert.equal(remainingSearchTime(115000,1000,116000),1);
 assert.equal(remainingSearchTime(115000,1000,200000),1);
 assert.equal(deliveryFromHeader('180000',120000),180000);
 for(const value of [null,'','NaN','0','300001','120000.5'])assert.equal(deliveryFromHeader(value,120000),120000);
 assert.equal(remainingSearchTime(deliveryFromHeader('120000',60000),1000,61000),60000);
});
