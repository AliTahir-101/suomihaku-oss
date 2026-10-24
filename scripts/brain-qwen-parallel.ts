/** Bounded parallel executor for the SAME immutable Qwen batches and receipts. */
import {Client,Pool} from "pg";
import {readFile,writeFile,open,rename,unlink,stat} from "node:fs/promises";
import {join,resolve} from "node:path";
import {gzipSync,gunzipSync} from "node:zlib";
import {loadLocalDatabase} from "./local-env";
import {verifyArchive,canonical,hash,diskGuard} from "./corpus-portable";
import {batches,bulkRequest,reserve,validateBatch,type Item,type VectorBatch} from "./brain-qwen-bulk";
import {boundedModelJson} from "../src/lib/brain/model-provider";
import {embeddingVectors} from "../src/lib/brain/embedding-contract";
const [directoryArg,concurrencyArg,maxArg]=process.argv.slice(2),directory=resolve(directoryArg??"");
const concurrency=Number(concurrencyArg??8),maxRequests=Number(maxArg??25000);
if(!directoryArg||!Number.isInteger(concurrency)||concurrency<1||concurrency>16||!Number.isInteger(maxRequests)||maxRequests<1||maxRequests>25000)throw Error("PARALLEL_ARGUMENTS");
const local=loadLocalDatabase(),db=new Client({connectionString:local.connectionString}),pool=new Pool({connectionString:local.connectionString,max:concurrency});await db.connect();
let lock:Awaited<ReturnType<typeof open>>|undefined;
const lockPath="artifacts/persona-review.lock";
const receipts:{name:string;sha256:string;count:number;kind:string}[]=[];
let count=0,requests=0,reused=0,failed=false,budget:unknown;
const started=Date.now();
async function get(key:string){const r=await db.query('SELECT value FROM "AppMetadata" WHERE key=$1',[key]);return r.rows[0]?JSON.parse(r.rows[0].value):null;}
async function put(key:string,value:unknown){await db.query('INSERT INTO "AppMetadata"(key,value,"updatedAt") VALUES($1,$2,now()) ON CONFLICT(key) DO UPDATE SET value=excluded.value,"updatedAt"=now()',[key,JSON.stringify(value)]);}
const report=async(state:string)=>{const value={state,concurrency,completedChunks:count,completedBatches:receipts.length,requestsThisPass:requests,reusedBatches:reused,elapsedSeconds:Math.round((Date.now()-started)/1000),budget,at:new Date().toISOString()};await writeFile(join(directory,"parallel-progress.json"),JSON.stringify(value,null,2));console.log(JSON.stringify(value));};
try {
 if(!(await db.query("SELECT pg_try_advisory_lock(747311) AS ok")).rows[0].ok)throw Error("PARALLEL_ALREADY_RUNNING");
 lock=await open(lockPath,"wx");await lock.writeFile(JSON.stringify({pid:process.pid,kind:"qwen-parallel",directory,at:new Date().toISOString()}));
 const binding=JSON.parse(await readFile(join(directory,"binding.json"),"utf8")),{bindingHash,...signed}=binding;
 if(hash(canonical(signed))!==bindingHash)throw Error("PARALLEL_BINDING_HASH");
 for(const [path,digest] of Object.entries(binding.code))if(hash(await readFile(path))!==digest)throw Error("PARALLEL_CODE_CHANGED");
 const manifest=await verifyArchive(binding.archive);if(hash(canonical(manifest))!==binding.manifestHash)throw Error("PARALLEL_ARCHIVE_CHANGED");
 if(hash(canonical(JSON.parse(await readFile(join(directory,"metadata.json"),"utf8"))))!==binding.metadataHash)throw Error("PARALLEL_METADATA_CHANGED");
 if(bulkRequest(process.env,["probe"]).space!==binding.space||process.env.CF_ACCOUNT_ID!==binding.account)throw Error("PARALLEL_SPACE_CHANGED");
 const run=directory.split(/[\\/]/).pop()!,jobKey="brain-qwen-bulk:"+run;
 if((await get(jobKey))?.bindingHash!==bindingHash)throw Error("PARALLEL_JOB_MISSING");
 await writeFile(join(directory,"parallel-executor.json"),JSON.stringify({codeHash:hash(await readFile("scripts/brain-qwen-parallel.ts")),bindingHash,concurrency,maxRequests,at:new Date().toISOString()},null,2));
 const execute=async(items:Item[],index:number)=>{
  const name=`vectors-${String(index).padStart(6,"0")}.json.gz`,path=join(directory,name),key=jobKey+":batch:"+index;
  const receipt=await get(key);let zipped:Buffer|undefined,batch:VectorBatch|undefined;
  try{if((await stat(path)).size>4*1024**2)throw Error("PARALLEL_FILE_BOUND");zipped=await readFile(path);batch=JSON.parse(gunzipSync(zipped,{maxOutputLength:4*1024**2}).toString());}catch(e){if((e as NodeJS.ErrnoException).code!=="ENOENT")throw e;}
  if(batch&&zipped){validateBatch(batch,items,bindingHash,binding.space);if(!await get(batch.reservation))throw Error("PARALLEL_RESERVATION_MISSING");if(receipt&&receipt.sha256!==hash(zipped))throw Error("PARALLEL_HASH_MISMATCH");reused++;}
  else {
   if(receipt)throw Error("PARALLEL_ARTIFACT_MISSING");
   if(failed||requests>=maxRequests||Date.now()-started>4*60*60_000)throw Error("PARALLEL_PASS_BOUND");
   requests++;await diskGuard(directory,32*1024**2);
   const texts=[...new Set(items.map(i=>i.text))],request=bulkRequest(process.env,texts);
   // Each reservation owns its own DB connection/transaction; no concurrent transaction interleaving.
   const client=await pool.connect();let reservation:string;
   try{const r=await reserve(client as unknown as Client,binding.account,key,texts);reservation=r.reservation;budget=r.budget;}finally{client.release();}
   const response=await fetch(request.url,{method:"POST",headers:request.headers,body:request.body,redirect:"error",signal:AbortSignal.timeout(30000)});
   if(!response.ok){await response.body?.cancel();throw Error("PARALLEL_PROVIDER_HTTP_"+response.status);}
   const vectors=embeddingVectors("cloudflare",await boundedModelJson(response,4*1024**2),texts.length,1024),byText=new Map(texts.map((t,i)=>[t,vectors[i]]));
   batch={schema:1,binding:bindingHash,inputHash:hash(canonical(items)),space:binding.space,reservation,items:items.map(({text,...item})=>({...item,vector:byText.get(text)!}))};
   validateBatch(batch,items,bindingHash,binding.space);zipped=gzipSync(JSON.stringify(batch));
   const f=await open(path+".tmp","w");try{await f.writeFile(zipped);await f.sync();}finally{await f.close();}await rename(path+".tmp",path);
  }
  await put(key,{sha256:hash(zipped!),count:items.length,inputHash:batch!.inputHash});
  return {name,sha256:hash(zipped!),count:items.length,kind:items[0].kind};
 };
 const failures:unknown[]=[];
 let index=0,pending:Promise<{name:string;sha256:string;count:number;kind:string}|null>[]=[];
 const flush=async()=>{
  const results=await Promise.all(pending);pending=[];
  for(const r of results)if(r){receipts.push(r);count+=r.count;}
  if(failed){await report("paused-after-error");throw failures[0];}
 };
 for await(const items of batches(binding.archive,manifest)){
  pending.push(execute(items,index++).catch(e=>{failed=true;failures.push(e);return null;}));
  if(pending.length>=concurrency){await flush();if(receipts.length%80<concurrency)await report("embedding");}
 }
 if(pending.length)await flush();
 receipts.sort((a,b)=>a.name.localeCompare(b.name));
 const methodCount=receipts.filter(r=>r.kind==="methods").reduce((s,r)=>s+r.count,0);
 if(count!==manifest.counts.webChunks+manifest.counts.ptvChunks+methodCount||methodCount<1)throw Error("PARALLEL_COVERAGE");
 const result={schema:1,kind:"qwen-portable-vectors",bindingHash,space:binding.space,sourceManifestHash:binding.manifestHash,metadataHash:binding.metadataHash,counts:manifest.counts,chunks:count,files:receipts,qualityValidated:false,publicChatEnabled:false};
 const f=await open(join(directory,"index-manifest.json.tmp"),"w");try{await f.writeFile(JSON.stringify(result,null,2));await f.sync();}finally{await f.close();}await rename(join(directory,"index-manifest.json.tmp"),join(directory,"index-manifest.json"));
 await put(jobKey,{bindingHash,state:"embedded-not-activated",manifestHash:hash(canonical(result)),completedAt:new Date().toISOString()});await report("embedded-not-activated");
}catch(e){const code=e instanceof Error&&/^[A-Z][A-Z0-9_]+$/.test(e.message)?e.message:"PARALLEL_FAILED_DETAILS_WITHHELD";await writeFile(join(directory,"parallel-error.json"),JSON.stringify({code,at:new Date().toISOString()}));console.error(code);process.exitCode=1;}
finally {if(lock){await lock.close();await unlink(lockPath);}await pool.end();await db.end();}
