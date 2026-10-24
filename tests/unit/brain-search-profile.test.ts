import test from 'node:test';
import assert from 'node:assert/strict';
import {createSearchProfile,type ProfileEvent} from '../../src/lib/brain/search-profile';
void test('timings include failures without retaining inputs, outputs or errors',async()=>{
 let now=0;const events:ProfileEvent[]=[];
 const profile=createSearchProfile('fixture',e=>events.push(e),()=>now);
 const value=await profile.measure('planning',async()=>{now=25;return {secret:'private answer'};});
 assert.equal(value.secret,'private answer');
 const failure=Error('private question');
 await assert.rejects(()=>profile.measure('model',async()=>{now=70;throw failure;}),e=>e===failure);
 assert.deepEqual(events.map(e=>[e.stage,e.elapsedMs,e.outcome,e.sequence]),[['planning',25,'ok',1],['model',45,'error',2]]);
 assert.ok(!JSON.stringify(events).includes('private'));
});
void test('profiling never serializes separate users or changes failure semantics',async()=>{
 let release!:()=>void;const pending=new Promise<void>(r=>{release=r;});
 const a=createSearchProfile('a',()=>{}),b=createSearchProfile('b',()=>{throw Error('logger unavailable');});
 const slow=a.measure('model',()=>pending);
 assert.equal(await b.measure('model',async()=>42),42);
 release();await slow;
 await assert.rejects(()=>b.measure('model',async()=>{throw Error('guard');}),/guard/);
});

void test('local inference remains serialized until profiled provider work settles',async()=>{
 const {structuredChat}=await import('../../src/lib/brain/chat-provider');
 const old={APP_ENV:process.env.APP_ENV,BRAIN_CHAT_PROVIDER:process.env.BRAIN_CHAT_PROVIDER};
 const originalFetch=globalThis.fetch;
 process.env.APP_ENV='local';process.env.BRAIN_CHAT_PROVIDER='ollama';
 let release!:()=>void;const pending=new Promise<void>(r=>{release=r;});let calls=0;
 globalThis.fetch=async()=>{calls++;await pending;return Response.json({done:true,message:{content:'{}'}});};
 try {
  const profile=createSearchProfile('local-fixture',()=>{});
  const signal=AbortSignal.timeout(2000);
  const first=structuredChat('Fixture',[],{type:'object'},signal,true,512,profile);
  await assert.rejects(()=>structuredChat('Fixture',[],{type:'object'},signal,true,512,profile),/busy/);
  assert.equal(calls,1);release();assert.deepEqual(await first,{});
  assert.deepEqual(await structuredChat('Fixture',[],{type:'object'},signal,true,512,profile),{});
 }finally{release();globalThis.fetch=originalFetch;for(const [key,value] of Object.entries(old)){if(value===undefined)delete process.env[key];else process.env[key]=value;}}
});
