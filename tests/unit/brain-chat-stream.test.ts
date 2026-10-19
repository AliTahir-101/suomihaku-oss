import test from "node:test";
import assert from "node:assert/strict";
import {consumeChatStream} from "../../src/lib/brain/chat-stream";
import {chatCopy} from "../../src/lib/brain/chat-copy";
const encode=(s:string)=>new TextEncoder().encode(s);
void test("a completed answer cannot become an error due to late frames or cancellation failure",async()=>{
 const received:string[]=[];
 const stream=new ReadableStream<Uint8Array>({start(c){c.enqueue(encode('{"type":"result","markdown":"done","sources":[]}\n{"type":"error"}\n'));},cancel(){throw Error("disconnected");}});
 await consumeChatStream(stream,f=>{received.push(JSON.parse(f).type)});
 assert.deepEqual(received,["result"]);
});
void test("split frames work, but interrupted and oversized streams fail before an answer",async()=>{
 const frames:string[]=[];const stream=new ReadableStream<Uint8Array>({start(c){c.enqueue(encode('{"type":"pro'));c.enqueue(encode('gress"}\n{"type":"result"}\n'));c.close();}});
 await consumeChatStream(stream,f=>{frames.push(JSON.parse(f).type)});assert.deepEqual(frames,["progress","result"]);
 await assert.rejects(consumeChatStream(new ReadableStream({start(c){c.close();}}),()=>{}),/INCOMPLETE/);
 await assert.rejects(consumeChatStream(new ReadableStream({start(c){c.enqueue(encode('x'.repeat(100001)));c.close();}}),()=>{}),/BUDGET/);
});
void test("error and limit events terminate exactly once; generic errors do not invent a provider quota",async()=>{
 for(const type of ["error","limit"]){let n=0;await consumeChatStream(new ReadableStream({start(c){c.enqueue(encode(JSON.stringify({type})+'\n'));c.close();}}),()=>{n++});assert.equal(n,1);}
 for(const c of Object.values(chatCopy))assert.doesNotMatch(c.error,/provider|usage limit|käyttöraja|användningsgräns|лимит/i);
});
