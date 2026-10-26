import {chunkDocuments} from "../src/lib/brain/rag";
import {reviewedRagCorpus} from "../src/lib/brain/rag-corpus";
/** Incremental Qwen preparation; only unchanged pinned-space vectors may be reused.
 * Produces a new immutable generation and never changes production or chat settings. */
import {Client} from "pg";
import {readFile,mkdir,open,unlink,rename} from "node:fs/promises";
import {join,resolve} from "node:path";
import {gzipSync,gunzipSync} from "node:zlib";
import {loadLocalDatabase} from "./local-env";
import {canonical,hash,diskGuard,verifyArchive} from "./corpus-portable";
import {batches,bulkRequest,estimatedMicroUsd,validateBatch} from "./brain-qwen-bulk";
import {VectorReuse,type ReferenceBatch} from "./qwen-vector-reuse";
import {embeddingVectors} from "../src/lib/brain/embedding-contract";
import {boundedModelJson} from "../src/lib/brain/model-provider";

const [archiveArg,run,priorArg,maxArg]=process.argv.slice(2);
const max=Number(maxArg??250);
if(!archiveArg||!priorArg||!run||!/^[a-z0-9-]{1,70}$/.test(run)||!Number.isInteger(max)||max<1||max>250)throw Error("REFRESH_ARGUMENTS");
const local=loadLocalDatabase(),db=new Client({connectionString:local.connectionString});
const archive=resolve(archiveArg),directory=resolve("artifacts/qwen-bulk",run);
await diskGuard("artifacts",16*1024**2);await mkdir(directory,{recursive:true});await db.connect();
const lockPath="artifacts/persona-review.lock";let lock:Awaited<ReturnType<typeof open>>|undefined;
let progress:Record<string,unknown>={state:"verifying",run};
async function put(key:string,value:unknown){await db.query('INSERT INTO "AppMetadata"(key,value,"updatedAt") VALUES($1,$2,now()) ON CONFLICT(key) DO UPDATE SET value=excluded.value,"updatedAt"=now()',[key,JSON.stringify(value)]);}
async function get(key:string){const r=await db.query('SELECT value FROM "AppMetadata" WHERE key=$1',[key]);return r.rows[0]?JSON.parse(r.rows[0].value):null;}
async function atomic(path:string,value:unknown){const f=await open(path+".tmp","w");try{await f.writeFile(JSON.stringify(value,null,2));await f.sync();}finally{await f.close();}await rename(path+".tmp",path);}
async function reserve(key:string,texts:string[]){
 await db.query("BEGIN");try{
  await db.query("SELECT pg_advisory_xact_lock(747310)");
  const budgetKey="brain-provider-comparison-budget:"+process.env.CF_ACCOUNT_ID+":2026-10";
  const b=await get(budgetKey),cost=estimatedMicroUsd(texts),old=await get(key+":attempts")??{count:0};
  if(!b||b.taskLimit!==20000000||b.priorAllocation!==8870000||b.limit!==11130000||
    !Number.isSafeInteger(b.reserved)||b.reserved<0||b.reserved+cost>b.limit||
    b.priorAllocation+b.reserved+cost>b.taskLimit||old.count>=3)throw Error("REFRESH_BUDGET_OR_ATTEMPTS");
  b.reserved+=cost;b.requests++;old.count++;
  const reservation=key+":reservation:"+old.count;
  await put(budgetKey,b);await put(key+":attempts",old);await put(reservation,{cost,inputHash:hash(canonical(texts)),at:new Date().toISOString()});
  await db.query("COMMIT");return reservation;
 }catch(e){await db.query("ROLLBACK");throw e;}
}
try{
 if(!(await db.query("SELECT pg_try_advisory_lock(747311) AS ok")).rows[0].ok)throw Error("MODEL_JOB_ACTIVE");
 lock=await open(lockPath,"wx");await lock.writeFile(JSON.stringify({pid:process.pid,run,kind:"qwen-refresh"}));
 if(Number((await db.query('SELECT count(*) AS n FROM "BrainIngestSource" WHERE enabled')).rows[0].n))throw Error("INGESTION_MUST_BE_PAUSED");
 const manifest=await verifyArchive(archive);if(manifest.profile!=="text")throw Error("REFRESH_TEXT_REQUIRED");
 const preflight=JSON.parse(await readFile("artifacts/brain-production-preflight-latest.json","utf8"));
 if(preflight.manifestHash!==hash(canonical(manifest)))throw Error("REFRESH_PREFLIGHT");
 const metadata=JSON.parse(await readFile(join(preflight.directory,"metadata.json"),"utf8"));
 if(hash(canonical(metadata))!==preflight.metadataHash)throw Error("REFRESH_METADATA");
 const space=bulkRequest(process.env,["probe"]).space;
 const reuse=await VectorReuse.open(resolve(priorArg),space,true);
 const sourceFiles=["scripts/brain-qwen-refresh.ts","scripts/qwen-vector-reuse.ts","scripts/brain-qwen-bulk.ts","scripts/corpus-portable.ts","src/lib/brain/embedding-contract.ts"];
 const code=Object.fromEntries(await Promise.all(sourceFiles.map(async f=>[f,hash(await readFile(f))])));
 const signed={version:2,archive,manifestHash:hash(canonical(manifest)),metadataHash:preflight.metadataHash,space,code,account:process.env.CF_ACCOUNT_ID,batchSize:16,reuse:{directory:reuse.directory,indexHash:reuse.indexHash,bindingHash:reuse.bindingHash}};
 const bindingHash=hash(canonical(signed)),jobKey="brain-qwen-refresh:"+run;
 const old=await get(jobKey);
 if(old&&old.bindingHash!==bindingHash)throw Error("REFRESH_RESUME_CHANGED");
 if(!old){await atomic(join(directory,"binding.json"),{...signed,bindingHash});await atomic(join(directory,"metadata.json"),metadata);await atomic(join(directory,"source-manifest.json"),manifest);await put(jobKey,{bindingHash,state:"preparing"});}
 else {const b=JSON.parse(await readFile(join(directory,"binding.json"),"utf8"));if(b.bindingHash!==bindingHash)throw Error("REFRESH_FILE_CHANGED");}
 const receipts:{name:string;sha256:string;count:number;kind:string}[]=[];
 let index=0,count=0,requests=0,newChunks=0,reusedChunks=0,complete=true;
 const started=Date.now();
 for await(const items of batches(archive,manifest)){
  if(Date.now()-started>30*60_000){complete=false;break;}
  const name="vectors-"+String(index).padStart(6,"0")+".json.gz",path=join(directory,name),key=jobKey+":batch:"+index;
  let zipped:Buffer|undefined,batch:ReferenceBatch|undefined;
  try{zipped=await readFile(path);if(zipped.length>4*1024**2)throw Error("REFRESH_FILE_BOUND");batch=JSON.parse(gunzipSync(zipped,{maxOutputLength:4*1024**2}).toString());}
  catch(e){if((e as NodeJS.ErrnoException).code!=="ENOENT")throw e;}
  if(batch){
   validateBatch(await reuse.expand(batch),items,bindingHash,space);
   const receipt=await get(key);
   if(!await get(batch.reservation)||receipt&&receipt.sha256!==hash(zipped!))throw Error("REFRESH_RECEIPT_CHANGED");
  }else{
   const origins=items.map(i=>reuse.ref(i)),texts=[...new Set(items.filter((_,i)=>!origins[i]).map(i=>i.text))];
   if(texts.length&&requests>=max){complete=false;break;}
   await diskGuard(directory,16*1024**2);
   let vectors:number[][]=[],reservation=key+":reuse";
   if(texts.length){
    const request=bulkRequest(process.env,texts);reservation=await reserve(key,texts);requests++;
    const response=await fetch(request.url,{method:"POST",headers:request.headers,body:request.body,redirect:"error",signal:AbortSignal.timeout(30000)});
    if(!response.ok){await response.body?.cancel();throw Error("REFRESH_PROVIDER_HTTP_"+response.status);}
    vectors=embeddingVectors("cloudflare",await boundedModelJson(response,4*1024**2),texts.length,1024);
   }else await put(reservation,{reuse:signed.reuse,inputHash:hash(canonical(items)),at:new Date().toISOString()});
   const byText=new Map(texts.map((t,i)=>[t,vectors[i]]));
   batch={schema:2,binding:bindingHash,inputHash:hash(canonical(items)),space,reservation,reuse:signed.reuse,items:items.map(({text,...item},i)=>({...item,...(origins[i]?{origin:origins[i]!}:{vector:byText.get(text)!})}))};
   validateBatch(await reuse.expand(batch),items,bindingHash,space);
   zipped=gzipSync(JSON.stringify(batch));
   const f=await open(path+".tmp","w");try{await f.writeFile(zipped);await f.sync();}finally{await f.close();}await rename(path+".tmp",path);
  }
  await put(key,{sha256:hash(zipped!),count:items.length,inputHash:batch.inputHash});
  reusedChunks+=batch.items.filter(i=>"origin" in i).length;newChunks+=batch.items.filter(i=>"vector" in i).length;
  receipts.push({name,sha256:hash(zipped!),count:items.length,kind:items[0].kind});count+=items.length;index++;
  if(index%100===0){progress={state:"preparing",run,completedChunks:count,completedBatches:index,requests,newChunks,reusedChunks,at:new Date().toISOString()};await atomic(join(directory,"progress.json"),progress);console.log(JSON.stringify(progress));}
 }
 if(complete){
  const expected=manifest.counts.webChunks+manifest.counts.ptvChunks+chunkDocuments(reviewedRagCorpus,new Date(manifest.snapshotAt)).length;
  if(count!==expected)throw Error("REFRESH_COVERAGE");
  const result={schema:1,kind:"qwen-portable-vectors",bindingHash,space,sourceManifestHash:signed.manifestHash,metadataHash:signed.metadataHash,counts:manifest.counts,chunks:count,files:receipts,reuse:signed.reuse,qualityValidated:false,publicChatEnabled:false};
  await atomic(join(directory,"index-manifest.json"),result);await put(jobKey,{bindingHash,state:"embedded-not-activated",manifestHash:hash(canonical(result))});
 }
 progress={state:complete?"embedded-not-activated":"paused-at-batch-boundary",run,completedChunks:count,completedBatches:index,requests,newChunks,reusedChunks,at:new Date().toISOString()};
 await atomic(join(directory,"progress.json"),progress);console.log(JSON.stringify(progress));
}catch(e){const error=e instanceof Error&&/^[A-Z0-9_]+$/.test(e.message)?e.message:"REFRESH_FAILED_DETAILS_WITHHELD";await atomic(join(directory,"last-error.json"),{error,progress,at:new Date().toISOString()});console.error(error);process.exitCode=1;}
finally{if(lock){await lock.close();await unlink(lockPath);}await db.end();}
