import test from 'node:test';
import assert from 'node:assert/strict';
import {searchTimeouts,remainingSearchTime} from '../../src/lib/brain/search-timeouts';
void test('only local admin inference gets the longer bounded deadline; delivery outlasts processing',()=>{
 for(const APP_ENV of ['local','dev','production']) for(const BRAIN_CHAT_PROVIDER of ['ollama','cloudflare','openai']) for(const admin of [true,false]) {
  const time=searchTimeouts({APP_ENV,BRAIN_CHAT_PROVIDER},admin);
  assert.equal(time.processingMs,APP_ENV==='local'&&BRAIN_CHAT_PROVIDER==='ollama'&&admin?120000:55000);
  assert.equal(time.retrievalMs,time.processingMs===120000?30000:10000);
  assert.ok(time.deliveryMs>time.processingMs);
  assert.equal(time.deliveryMs,time.processingMs===120000?130000:60000);
 }
});

void test('admission elapsed time reduces processing time and cannot renew the deadline',()=>{
 assert.equal(remainingSearchTime(55000,1000,6000),50000);
 assert.equal(remainingSearchTime(55000,1000,56000),1);
 assert.equal(remainingSearchTime(55000,1000,90000),1);
});
