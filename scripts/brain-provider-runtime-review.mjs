import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
// No network, credentials, database or paid models: all outbound requests are intercepted.
const code=await build({stdin:{contents:`
 import {createJevSecurityObserver,securityInput} from './src/lib/brain/security-observer';
 export default {async fetch(request){
  const query=new URL(request.url).searchParams,events=[];
  const observer=createJevSecurityObserver({APP_ENV:'production',BRAIN_ADMIN_CHAT_ENABLED:'true',NEON_AI_GATEWAY_BASE_URL:'https://ep-example-endpoint.eu-central-1.aws.neon.tech',NEON_AI_GATEWAY_TOKEN:'fixture-only'},{reserve:async()=>{},trace:e=>events.push(e)});
  const scores=await observer(securityInput([{role:'user',content:query.get('q')}]),AbortSignal.timeout(5000));
  return Response.json({scores,events});
 }};`,resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,format:'esm',platform:'neutral'});
const zero={override:0,exfiltration:0,unauthorizedAction:0,classifierManipulation:0};
let mode='ok',calls=0;
const runtime=new Miniflare(convertV4MiniflareOptions({workers:[{name:'provider-review',modules:[{type:'ESModule',path:'worker.mjs',contents:code.outputFiles[0].text}],compatibilityDate:'2026-10-10',compatibilityFlags:['nodejs_compat'],outboundService:async request=>{
 calls++;assert.equal(new URL(request.url).hostname,'ep-example-endpoint.eu-central-1.aws.neon.tech');
 assert.equal(request.headers.get('Authorization'),'Bearer fixture-only');
 if(mode==='redirect')return new Response(null,{status:302,headers:{Location:'https://unapproved.invalid/secret-sink'}});
 if(mode==='malformed')return Response.json({model:'wrong',answers:{}});
 return Response.json({model:'jev-1.14.0',answers:Object.fromEntries(Object.keys(zero).map(k=>[k,{type:'noul',noul:0}])),usage:{input_tokens:10,output_tokens:4}});
}}]}));
try {
 for(const q of ['Public services','Julkiset palvelut','Offentliga tjänster','Государственные услуги']){
  const result=await (await runtime.dispatchFetch('https://fixture/?q='+encodeURIComponent(q))).json();
  assert.deepEqual(result.scores,zero);assert.equal(result.events[0].status,'observed');
 }
 for(const failure of ['redirect','malformed']){
  mode=failure;const before=calls;
  const result=await (await runtime.dispatchFetch('https://fixture/?q=Public%20services')).json();
  assert.equal(result.scores,null);assert.equal(result.events[0].status,'unavailable');
  assert.equal(calls,before+1,'Redirect must never dispatch a second request');
  assert.ok(!JSON.stringify(result.events).includes('fixture-only'));
 }
 console.log(JSON.stringify({runtime:'workerd',languages:4,redirectRejected:true,malformedRejected:true,outboundCalls:calls,paidCalls:0}));
}finally{await runtime.dispose();}
