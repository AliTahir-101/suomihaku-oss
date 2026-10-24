/** Offline public-corpus index builder. Never enables chat or changes source rows. */
import { Client } from "pg";
import { readFile, writeFile, mkdir, open, rename, unlink, stat } from "node:fs/promises";
import { resolve, join } from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import { loadLocalDatabase } from "./local-env";
import { canonical, hash, diskGuard, verifyArchive, readPart, type Manifest } from "./corpus-portable";
import { embeddingRequest, embeddingVectors } from "../src/lib/brain/embedding-contract";
import { boundedModelJson } from "../src/lib/brain/model-provider";
import { chunkDocuments } from "../src/lib/brain/rag";
import { reviewedRagCorpus } from "../src/lib/brain/rag-corpus";

export const BATCH_SIZE = 16;
export const BULK_LIMIT_MICRO_USD = 4_000_000;
export const REVISION = "cf-cb254e3b-372b-4d4e-8526-ada79940427a-20261023";
export type Item = { kind: string; id: string; sourceId: string; text: string; textHash: string };
export type VectorBatch = { schema: 1; binding: string; inputHash: string; space: string; reservation: string; items: { kind: string; id: string; sourceId: string; textHash: string; vector: number[] }[] };
export const estimatedMicroUsd = (texts: string[]) => Math.ceil(texts.reduce((s,t)=>s+Buffer.byteLength(t)+128,0)*0.0118*1.2);
export function bulkRequest(env: NodeJS.ProcessEnv, texts: string[]) {
  if (!texts.length || texts.length>BATCH_SIZE || texts.some(t=>!t.trim() || Buffer.byteLength(t)>3000) || texts.reduce((n,t)=>n+Buffer.byteLength(t),0)>12000) throw Error("BULK_INPUT_BOUND");
  const request=embeddingRequest({...env,BRAIN_EMBEDDING_PROVIDER:"cloudflare",BRAIN_REMOTE_EMBEDDINGS_ENABLED:"true",BRAIN_EMBEDDING_REVISION:REVISION},texts.slice(0,1),"document");
  // Offline batching only: preserve the request-facing four-text bound.
  return {...request,count:texts.length,body:JSON.stringify({documents:texts})};
}
export function validateBatch(batch: VectorBatch, items: Item[], binding: string, space: string) {
  if (batch.schema!==1 || batch.binding!==binding || batch.space!==space || batch.inputHash!==hash(canonical(items)) || !batch.reservation || batch.items.length!==items.length) throw Error("BULK_BATCH_BINDING");
  batch.items.forEach((v,i)=>{
    const item=items[i];
    if(v.id!==item.id || v.kind!==item.kind || v.sourceId!==item.sourceId || v.textHash!==item.textHash) throw Error("BULK_BATCH_IDENTITY");
  });
  embeddingVectors("cloudflare",{success:true,result:{data:batch.items.map(i=>i.vector)}},items.length,1024);
}
export async function* batches(archive: string, manifest: Manifest): AsyncGenerator<Item[]> {
  let pending:Item[]=[],bytes=0;
  const group=function*(items:Item[]) {
    for(const item of items) {
      const size=Buffer.byteLength(item.text);
      if(pending.length && (pending.length>=BATCH_SIZE || bytes+size>12000 || pending[0].kind!==item.kind)) {yield pending;pending=[];bytes=0;}
      pending.push(item);bytes+=size;
    }
  };
  for(const part of manifest.files.filter(p=>["webChunks","ptvChunks"].includes(p.dataset))) {
    const records=await readPart(archive,part);
    for(const batch of group(records.map(raw=>{
      const row=(raw as {row:Record<string,unknown>}).row;
      const text=String(row.text);
      return {kind:part.dataset,id:String(row.id),sourceId:String(row.url??row.documentId),text,textHash:hash(text)};
    }))) yield batch;
  }
  const methods=chunkDocuments(reviewedRagCorpus,new Date(manifest.snapshotAt)).map(c=>({kind:"methods",id:c.hash,sourceId:c.documentId,text:c.context+"\n"+c.text,textHash:hash(c.context+"\n"+c.text)}));
  for(const batch of group(methods)) yield batch;
  if(pending.length) yield pending;
}

async function get(db: Client,key: string) {
  const r=await db.query('SELECT value FROM "AppMetadata" WHERE key=$1',[key]);
  return r.rows.length?JSON.parse(r.rows[0].value):null;
}
async function put(db: Client,key: string,value: unknown) {
  await db.query('INSERT INTO "AppMetadata" (key,value,"updatedAt") VALUES($1,$2,now()) ON CONFLICT(key) DO UPDATE SET value=excluded.value,"updatedAt"=now()',[key,JSON.stringify(value)]);
}
export async function reserve(db: Client,account: string,batchKey: string,texts: string[]) {
  await db.query("BEGIN");
  try {
    await db.query("SELECT pg_advisory_xact_lock(747310)");
    const month=new Date().toISOString().slice(0,7), budgetKey=`brain-qwen-bulk-budget:${account}:${month}`;
    const budget=await get(db,budgetKey)??{limit:BULK_LIMIT_MICRO_USD,reserved:0,requests:0};
    const attempt=await get(db,batchKey+":attempts")??{count:0};
    const cost=estimatedMicroUsd(texts);
    if(budget.limit!==BULK_LIMIT_MICRO_USD || budget.reserved+cost>budget.limit) throw Error("BULK_SHARED_BUDGET_LIMIT");
    if(attempt.count>=3) throw Error("BULK_ATTEMPT_LIMIT");
    budget.reserved+=cost;budget.requests++;attempt.count++;
    const reservation=batchKey+":reservation:"+attempt.count;
    await put(db,budgetKey,budget);await put(db,batchKey+":attempts",attempt);
    await put(db,reservation,{budgetKey,cost,at:new Date().toISOString(),inputHash:hash(canonical(texts))});
    await db.query("COMMIT");return {reservation,budget};
  } catch(e) {await db.query("ROLLBACK");throw e;}
}
async function atomicJson(path: string,value: unknown) {
  const f=await open(path+".tmp","w");try {await f.writeFile(JSON.stringify(value,null,2));await f.sync();}finally{await f.close();}
  await rename(path+".tmp",path);
}
export async function build(archive: string,run: string,maxRequests=250) {
  if(!/^[a-z0-9-]{1,70}$/.test(run)||!Number.isInteger(maxRequests)||maxRequests<1||maxRequests>250) throw Error("BULK_ARGUMENTS");
  const local=loadLocalDatabase();
  const directory=resolve("artifacts/qwen-bulk",run);
  await diskGuard("artifacts",16*1024**2);await mkdir(directory,{recursive:true});
  const db=new Client({connectionString:local.connectionString});await db.connect();
  let lock: Awaited<ReturnType<typeof open>>|undefined;
  const lockPath="artifacts/persona-review.lock";
  let progress: Record<string,unknown>={run,state:"verifying-input",completedChunks:0,completedBatches:0};
  try {
    if(!(await db.query("SELECT pg_try_advisory_lock(747311) AS ok")).rows[0].ok) throw Error("BULK_ALREADY_RUNNING");
    lock=await open(lockPath,"wx");await lock.writeFile(JSON.stringify({pid:process.pid,kind:"qwen-bulk",run,at:new Date().toISOString()}));
    const manifest=await verifyArchive(archive);
    if(manifest.profile!=="text") throw Error("BULK_TEXT_ARCHIVE_REQUIRED");
    const codeFiles=["scripts/brain-qwen-bulk.ts","scripts/corpus-portable.ts","src/lib/brain/embedding-contract.ts","src/lib/brain/model-provider.ts","src/lib/brain/rag.ts","src/lib/brain/rag-corpus.ts","src/lib/brain/web-policy.ts","src/lib/brain/web-cache-policy.ts","src/lib/brain/ingestion/municipal-sources.ts"];
    const code=Object.fromEntries(await Promise.all(codeFiles.map(async f=>[f,hash(await readFile(f))])));
    const preflight=JSON.parse(await readFile("artifacts/brain-production-preflight-latest.json","utf8"));
    if(preflight.manifestHash!==hash(canonical(manifest))) throw Error("BULK_PREFLIGHT_MISMATCH");
    const metadata=JSON.parse(await readFile(join(preflight.directory,"metadata.json"),"utf8"));
    if(hash(canonical(metadata))!==preflight.metadataHash) throw Error("BULK_METADATA_HASH");
    const space=bulkRequest(process.env,["probe"]).space;
    const binding={version:1,archive:resolve(archive),manifestHash:hash(canonical(manifest)),metadataHash:preflight.metadataHash,space,code,account:process.env.CF_ACCOUNT_ID,batchSize:BATCH_SIZE};
    const bindingHash=hash(canonical(binding)), jobKey="brain-qwen-bulk:"+run;
    const old=await get(db,jobKey);
    if(old && old.bindingHash!==bindingHash) throw Error("BULK_RESUME_MISMATCH");
    if(!old) {
      await writeFile(join(directory,"binding.json"),JSON.stringify({...binding,bindingHash},null,2),{flag:"wx"});
      await writeFile(join(directory,"source-manifest.json"),JSON.stringify(manifest,null,2),{flag:"wx"});
      await writeFile(join(directory,"metadata.json"),JSON.stringify(metadata),{flag:"wx"});
      await put(db,jobKey,{bindingHash,startedAt:new Date().toISOString()});
    } else {
      const fileBinding=JSON.parse(await readFile(join(directory,"binding.json"),"utf8"));
      if(fileBinding.bindingHash!==bindingHash || hash(canonical(JSON.parse(await readFile(join(directory,"metadata.json"),"utf8"))))!==preflight.metadataHash) throw Error("BULK_ARTIFACT_BINDING");
    }
    let index=0,count=0,requests=0,reused=0;
    const receipts:{name:string;sha256:string;count:number;kind:string}[]=[];
    const started=Date.now();
    for await(const items of batches(archive,manifest)) {
      const name=`vectors-${String(index).padStart(6,"0")}.json.gz`,path=join(directory,name),key=jobKey+":batch:"+index;
      const receipt=await get(db,key);
      let saved: VectorBatch|undefined,zipped:Buffer|undefined;
      try {
        const info=await stat(path);if(info.size>4*1024**2) throw Error("BULK_ARTIFACT_SIZE");
        zipped=await readFile(path);saved=JSON.parse(gunzipSync(zipped,{maxOutputLength:4*1024**2}).toString());
      } catch(e) {if((e as NodeJS.ErrnoException).code!=="ENOENT")throw e;}
      if(saved && zipped) {
        validateBatch(saved,items,bindingHash,space);
        if(!await get(db,saved.reservation)) throw Error("BULK_RESERVATION_MISSING");
        if(receipt && receipt.sha256!==hash(zipped)) throw Error("BULK_ARTIFACT_CORRUPT");
        if(!receipt) await put(db,key,{sha256:hash(zipped),count:items.length,inputHash:hash(canonical(items))});
        reused++;
      } else {
        if(receipt) throw Error("BULK_ARTIFACT_MISSING");
        if(requests>=maxRequests || Date.now()-started>30*60_000) break;
        await diskGuard(directory,16*1024**2);
        // Reuse exact text within this request; retain every source/chunk identity.
        const texts=[...new Set(items.map(i=>i.text))],request=bulkRequest(process.env,texts);
        const {reservation,budget}=await reserve(db,process.env.CF_ACCOUNT_ID!,key,texts);
        requests++;
        const response=await fetch(request.url,{method:"POST",headers:request.headers,body:request.body,redirect:"error",signal:AbortSignal.timeout(30_000)});
        if(!response.ok) {await response.body?.cancel();throw Error("BULK_PROVIDER_HTTP_"+response.status);}
        const vectors=embeddingVectors("cloudflare",await boundedModelJson(response,4*1024**2),texts.length,1024);
        const byText=new Map(texts.map((t,i)=>[t,vectors[i]]));
        saved={schema:1,binding:bindingHash,inputHash:hash(canonical(items)),space,reservation,items:items.map(({text,...item})=>({...item,vector:byText.get(text)!}))};
        validateBatch(saved,items,bindingHash,space);
        zipped=gzipSync(JSON.stringify(saved));
        const f=await open(path+".tmp","w");try{await f.writeFile(zipped);await f.sync();}finally{await f.close();}
        await rename(path+".tmp",path);
        await put(db,key,{sha256:hash(zipped),count:items.length,inputHash:saved.inputHash});
        progress.budget=budget;
      }
      receipts.push({name,sha256:hash(zipped!),count:items.length,kind:items[0].kind});count+=items.length;index++;
      progress={...progress,state:"embedding",completedChunks:count,completedBatches:index,requestsThisPass:requests,reusedBatches:reused,at:new Date().toISOString()};
      if(index%10===0) {await atomicJson(join(directory,"progress.json"),progress);console.log(JSON.stringify(progress));}
    }
    const expected=manifest.counts.webChunks+manifest.counts.ptvChunks+chunkDocuments(reviewedRagCorpus,new Date(manifest.snapshotAt)).length;
    const complete=count===expected;
    if(count>expected)throw Error("BULK_COUNT_MISMATCH");
    if(complete) {
      const result={schema:1,kind:"qwen-portable-vectors",bindingHash,space,sourceManifestHash:binding.manifestHash,metadataHash:binding.metadataHash,counts:manifest.counts,chunks:count,files:receipts,qualityValidated:false,publicChatEnabled:false};
      await atomicJson(join(directory,"index-manifest.json"),result);
      await put(db,jobKey,{bindingHash,state:"embedded-not-activated",manifestHash:hash(canonical(result)),completedAt:new Date().toISOString()});
    }
    progress={...progress,state:complete?"embedded-not-activated":"paused-at-batch-boundary",completedChunks:count,expectedChunks:expected,completedBatches:index,requestsThisPass:requests,at:new Date().toISOString()};
    await atomicJson(join(directory,"progress.json"),progress);console.log(JSON.stringify(progress));
    return progress;
  } catch(e) {
    const code=e instanceof Error && /^[A-Z][A-Z0-9_]+$/.test(e.message)?e.message:"BULK_FAILED_DETAILS_WITHHELD";
    await atomicJson(join(directory,"last-error.json"),{code,at:new Date().toISOString(),progress});throw Error(code);
  } finally {if(lock){await lock.close();await unlink(lockPath);}await db.end();}
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const [archive,run,max]=process.argv.slice(2);
  if(!archive||!run)throw Error("BULK_ARGUMENTS");
  await build(resolve(archive),run,max?Number(max):250);
}
