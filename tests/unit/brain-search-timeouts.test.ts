import test from 'node:test';
import assert from 'node:assert/strict';
import {searchTimeouts} from '../../src/lib/brain/search-timeouts';
void test('only local admin inference gets the longer bounded deadline; delivery outlasts processing',()=>{
 for(const APP_ENV of ['local','dev','production']) for(const BRAIN_CHAT_PROVIDER of ['ollama','cloudflare','openai']) for(const admin of [true,false]) {
  const time=searchTimeouts({APP_ENV,BRAIN_CHAT_PROVIDER},admin);
  assert.equal(time.processingMs,APP_ENV==='local'&&BRAIN_CHAT_PROVIDER==='ollama'&&admin?120000:25000);
  assert.equal(time.retrievalMs,time.processingMs===120000?30000:10000);
  assert.ok(time.deliveryMs>time.processingMs);
  assert.ok(time.deliveryMs<=130000);
 }
});
