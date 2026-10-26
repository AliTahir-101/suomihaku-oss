import {VectorReuse,type ReferenceBatch} from "./qwen-vector-reuse";
/** Owner-authorized data-only transfer into inactive, immutable production generations. */
import {Client} from "pg";
import {spawnSync} from "node:child_process";
import {readFile,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {gunzipSync} from "node:zlib";
import {pathToFileURL} from "node:url";
import {Prisma} from "@prisma/client";
import {DATASETS,canonical,hash,verifyArchive,readPart,diskGuard} from "./corpus-portable";
import {batches,validateBatch,type VectorBatch} from "./brain-qwen-bulk";
import {loadLocalDatabase} from "./local-env";
import {describeSchema} from "../src/lib/brain/database-catalogue";
import {chunkDocuments} from "../src/lib/brain/rag";
import {reviewedRagCorpus} from "../src/lib/brain/rag-corpus";

export function vectorWireHash(vector:number[]) {
 const bytes=Buffer.alloc(4+vector.length*4);bytes.writeUInt16BE(vector.length,0);bytes.writeUInt16BE(0,2);
 vector.forEach((v,i)=>bytes.writeFloatBE(v,4+i*4));return hash(bytes);
}
async function verifyStoredVectors(db:Client,generation:string,batch:VectorBatch) {
 const rows=(await db.query(`SELECT id,"sourceId","textHash",encode(sha256(vector_send(embedding)),'hex') AS digest FROM "BrainQwenVector" WHERE "generationId"=$1 AND kind=$2 AND id=ANY($3::text[])`,[generation,batch.items[0].kind,batch.items.map(i=>i.id)])).rows;
 const expected=new Map(batch.items.map(i=>[i.id,i]));
 if(rows.length!==expected.size)throw Error("PROMOTE_STORED_VECTOR_COUNT");
 for(const row of rows){const v=expected.get(row.id)!;if(row.sourceId!==v.sourceId||row.textHash!==v.textHash||row.digest!==vectorWireHash(v.vector))throw Error("PROMOTE_STORED_VECTOR_HASH");}
}
export const PRODUCTION_HOST="ep-example-endpoint.eu-central-1.aws.neon.tech";
export function checkTarget(connection: string,local=false) {
 const u=new URL(connection);
 if(!["postgres:","postgresql:"].includes(u.protocol)||!u.username||!u.password||u.hash)throw Error("PROMOTE_TARGET");
 if(local) {if(!["127.0.0.1","localhost"].includes(u.hostname)||!/^\/suomihaku_test_[a-f0-9]{32}$/.test(u.pathname))throw Error("PROMOTE_LOCAL_TARGET");}
 else if(u.hostname!==PRODUCTION_HOST||u.pathname!=="/suomihaku_production"||u.searchParams.get("sslmode")!=="require") throw Error("PROMOTE_PRODUCTION_TARGET");
 return u;
}
export async function hiddenInput() {
 if(!process.stdin.isTTY)throw Error("PROMOTE_HIDDEN_TTY_REQUIRED");
 process.stdin.setRawMode(true);process.stdin.resume();console.log("Ready for hidden credential input.");
 return new Promise<string>((resolve,reject)=>{
  let value="";
  const finish=()=>{process.stdin.removeListener("data",read);process.stdin.setRawMode(false);process.stdin.pause();};
  const read=(data:Buffer)=>{for(const c of data.toString()){if(c==="\u0003"){finish();reject(Error("PROMOTE_CANCELLED"));return;}if(c==="\r"||c==="\n"){finish();resolve(value);return;}value+=c;if(value.length>4096){finish();reject(Error("PROMOTE_CREDENTIAL_BOUND"));return;}}};
  process.stdin.on("data",read);
 });
}
async function receipt(db:Client,key:string){const r=await db.query('SELECT value FROM "AppMetadata" WHERE key=$1',[key]);return r.rows[0]?.value;}
async function stamp(db:Client,key:string,value:unknown){await db.query('INSERT INTO "AppMetadata"(key,value,"updatedAt") VALUES($1,$2,now()) ON CONFLICT(key) DO UPDATE SET value=excluded.value,"updatedAt"=now()',[key,JSON.stringify(value)]);}
export function recordKey(row:Record<string,unknown>,dataset:string){const d=DATASETS.find(d=>d.name===dataset);if(!d)throw Error("PROMOTE_DATASET");return canonical(d.order.map(k=>row[k]));}
async function insertRecords(db:Client,generation:string,dataset:string,records:unknown[]) {
 const values=records.map(payload=>({key:recordKey((payload as {row:Record<string,unknown>}).row,dataset),contentHash:hash(canonical(payload)),payload}));
 await db.query(`INSERT INTO "BrainCorpusRecord"("generationId",dataset,key,"contentHash",payload) SELECT $1,$2,r.key,r."contentHash",r.payload FROM jsonb_to_recordset($3::jsonb) r(key text,"contentHash" text,payload jsonb)`,[generation,dataset,JSON.stringify(values)]);
}
async function verifyRecords(db:Client,generation:string,dataset:string,records:unknown[]) {
 const expected=new Map(records.map(payload=>[recordKey((payload as {row:Record<string,unknown>}).row,dataset),hash(canonical(payload))]));
 const actual=await db.query('SELECT key,"contentHash",payload FROM "BrainCorpusRecord" WHERE "generationId"=$1 AND dataset=$2 AND key=ANY($3::text[])',[generation,dataset,[...expected.keys()]]);
 if(actual.rows.length!==expected.size)throw Error("PROMOTE_RECORD_COUNT");
 for(const r of actual.rows)if(r.contentHash!==expected.get(r.key)||hash(canonical(r.payload))!==r.contentHash)throw Error("PROMOTE_RECORD_HASH");
}
async function protectExisting(db:Client) {
 const r=await db.query(`SELECT (SELECT count(*)::text FROM "User") AS users,(SELECT "currentBuildId" FROM "PtvCatalogue" WHERE key='finland-v1-live') AS ptv,(SELECT count(*)::text FROM "StatisticObservation") AS observations,(SELECT value FROM "AppMetadata" WHERE key='brain-search-settings') AS chat`);
 return r.rows[0];
}
export async function transferCorpus(connection:string,directory:string,local=false,maxParts=10000,fault?:"before-commit"|"after-commit") {
 checkTarget(connection,local);if(fault&&!local)throw Error("PROMOTE_FAULT_LOCAL_ONLY");loadLocalDatabase();await diskGuard("artifacts");
 const binding=JSON.parse(await readFile(join(directory,"binding.json"),"utf8"));
 const {bindingHash,...signed}=binding;
 if(hash(canonical(signed))!==bindingHash)throw Error("PROMOTE_BINDING_HASH");
 const manifest=await verifyArchive(binding.archive);
 if(manifest.profile!=="text"||hash(canonical(manifest))!==binding.manifestHash)throw Error("PROMOTE_ARCHIVE_HASH");
 const metadata=JSON.parse(await readFile(join(directory,"metadata.json"),"utf8"));
 if(hash(canonical(metadata))!==binding.metadataHash)throw Error("PROMOTE_METADATA_HASH");
 const id="qwen-"+bindingHash.slice(0,24),prefix="brain-promote:"+id;
 const db=new Client({connectionString:connection,connectionTimeoutMillis:15000,query_timeout:60000});await db.connect();
 let before:unknown;
 const report:Record<string,unknown>={generation:id,target:local?"local-rehearsal":"production-inactive",publicChatEnabled:false,state:"started",sourceCounts:manifest.counts,at:new Date().toISOString()};
 const reportPath=join(directory,local?"local-transfer.json":"production-transfer.json");
 try {
  if(!(await db.query("SELECT pg_try_advisory_lock(747312) AS ok")).rows[0].ok)throw Error("PROMOTE_ALREADY_RUNNING");
  before=await protectExisting(db);
  const migrate=spawnSync(process.execPath,["node_modules/prisma/build/index.js","migrate","deploy"],{env:{...process.env,DIRECT_DATABASE_URL:connection},encoding:"utf8",timeout:180000});
  if(migrate.status!==0)throw Error("PROMOTE_MIGRATION_FAILED_DETAILS_WITHHELD");
  const old=(await db.query('SELECT "archiveHash",space,manifest,metadata FROM "BrainCorpusGeneration" WHERE id=$1',[id])).rows[0];
  if(old) {if(old.archiveHash!==binding.manifestHash||old.space!==binding.space||hash(canonical(old.metadata))!==binding.metadataHash)throw Error("PROMOTE_GENERATION_CONFLICT");}
  else await db.query('INSERT INTO "BrainCorpusGeneration"(id,"archiveHash",space,manifest,metadata) VALUES($1,$2,$3,$4,$5)',[id,binding.manifestHash,binding.space,JSON.stringify(manifest),JSON.stringify(metadata)]);
  // Original metadata is retained; derive destination schema inventory separately after migrations.
  await stamp(db,prefix+":schema-catalogue",{at:new Date().toISOString(),entries:describeSchema(Prisma.dmmf.datamodel.models),notCoverageCertification:true});
  let completed=0;
  for(const part of manifest.files) {
   if(completed>=maxParts) {report.state="paused-at-part-boundary";break;}
   const key=prefix+":part:"+part.name;
   const oldReceipt=await receipt(db,key);
   if(oldReceipt) {if(JSON.parse(oldReceipt).sha256!==part.sha256)throw Error("PROMOTE_PART_CONFLICT");completed++;continue;}
   const records=await readPart(binding.archive,part);
   await db.query("BEGIN");
   try {
    for(let offset=0;offset<records.length;offset+=100) await insertRecords(db,id,part.dataset,records.slice(offset,offset+100));
    if(fault==="before-commit")throw Error("PROMOTE_TEST_BEFORE_COMMIT");
    await stamp(db,key,{sha256:part.sha256,rows:part.rows});await db.query("COMMIT");
    if(fault==="after-commit")throw Error("PROMOTE_TEST_AFTER_COMMIT");
   }catch(e){await db.query("ROLLBACK");throw e;}
   completed++;report.importedParts=completed;report.totalParts=manifest.files.length;
   await writeFile(reportPath,JSON.stringify(report,null,2));console.log(JSON.stringify({phase:"corpus-import",completed,total:manifest.files.length,dataset:part.dataset}));
  }
  if(completed<manifest.files.length)return report;
  // Re-read the transferred public envelopes, proving exact text and metadata, not merely count parity.
  const verified=await receipt(db,prefix+":source-verified");
  if(!verified) {
   for(const part of manifest.files) {
    const records=await readPart(binding.archive,part);
    for(let offset=0;offset<records.length;offset+=100) await verifyRecords(db,id,part.dataset,records.slice(offset,offset+100));
   }
   const counts=Object.fromEntries((await db.query('SELECT dataset,count(*)::integer AS n FROM "BrainCorpusRecord" WHERE "generationId"=$1 GROUP BY dataset',[id])).rows.map(r=>[r.dataset,r.n]));
   for(const d of DATASETS)if((counts[d.name]??0)!==manifest.counts[d.name])throw Error("PROMOTE_DATASET_COUNT");
   await stamp(db,prefix+":source-verified",{manifestHash:binding.manifestHash,counts,at:new Date().toISOString()});
   await db.query(`UPDATE "BrainCorpusGeneration" SET state='imported' WHERE id=$1 AND state='staging'`,[id]);
  }
  let index: {bindingHash:string;files:{name:string;sha256:string;count:number}[];chunks:number};
  try {index=JSON.parse(await readFile(join(directory,"index-manifest.json"),"utf8"));}catch(e){if((e as NodeJS.ErrnoException).code!=="ENOENT")throw e;report.state="imported-waiting-for-full-qwen-index";return report;}
  if(index.bindingHash!==bindingHash)throw Error("PROMOTE_VECTOR_BINDING");
  let number=0,total=0;
  let reuse:VectorReuse|undefined;
  for await(const items of batches(binding.archive,manifest)) {
   const part=index.files[number++];if(!part||part.name!==`vectors-${String(number-1).padStart(6,"0")}.json.gz`)throw Error("PROMOTE_VECTOR_ORDER");
   const data=await readFile(join(directory,part.name));if(data.length>4*1024**2||hash(data)!==part.sha256)throw Error("PROMOTE_VECTOR_HASH");
   const raw=JSON.parse(gunzipSync(data,{maxOutputLength:4*1024**2}).toString()) as VectorBatch|ReferenceBatch;
   if(raw.schema===2 && !reuse)reuse=await VectorReuse.open(raw.reuse.directory,binding.space);
   const batch=raw.schema===2?await reuse!.expand(raw):raw;
   validateBatch(batch,items,bindingHash,binding.space);
   const key=prefix+":vector:"+part.name;
   const oldReceipt=await receipt(db,key);
   if(oldReceipt){if(JSON.parse(oldReceipt).sha256!==part.sha256)throw Error("PROMOTE_VECTOR_RECEIPT");await verifyStoredVectors(db,id,batch);total+=items.length;continue;}
   await db.query("BEGIN");try {
    const rows=items.map((item,i)=>({...item,key:canonical([item.id]),sourceKey:canonical([item.sourceId]),embedding:JSON.stringify(batch.items[i].vector)}));
    const json=JSON.stringify(rows);
    const matches=await db.query(`WITH incoming AS (SELECT * FROM jsonb_to_recordset($2::jsonb) AS r(kind text,id text,"sourceId" text,"textHash" text,text text,key text,"sourceKey" text,embedding text))
      SELECT count(*)::integer AS n FROM incoming i
      LEFT JOIN "BrainCorpusRecord" p ON p."generationId"=$1 AND p.dataset=CASE i.kind WHEN 'webChunks' THEN 'webSources' ELSE 'ptvDocuments' END AND p.key=i."sourceKey"
      LEFT JOIN "BrainCorpusRecord" c ON c."generationId"=$1 AND c.dataset=i.kind AND c.key=i.key
      WHERE i.kind='methods' OR (p.key IS NOT NULL AND c.payload->'row'->>'text'=i.text AND (i.kind='webChunks' OR p.payload->'row'->>'status'='ready'))`,[id,json]);
    if(matches.rows[0].n!==items.length)throw Error("PROMOTE_VECTOR_PARENT_OR_TEXT");
    await db.query(`INSERT INTO "BrainQwenVector"("generationId",kind,id,"sourceId","textHash",text,language,embedding)
      SELECT $1,i.kind,i.id,i."sourceId",i."textHash",i.text,coalesce(p.payload->'row'->>'language','en'),i.embedding::vector
      FROM jsonb_to_recordset($2::jsonb) AS i(kind text,id text,"sourceId" text,"textHash" text,text text,key text,"sourceKey" text,embedding text)
      LEFT JOIN "BrainCorpusRecord" p ON p."generationId"=$1 AND p.dataset=CASE i.kind WHEN 'webChunks' THEN 'webSources' ELSE 'ptvDocuments' END AND p.key=i."sourceKey"`,[id,json]);
    await verifyStoredVectors(db,id,batch);
    await stamp(db,key,{sha256:part.sha256,rows:items.length});await db.query("COMMIT");
   }catch(e){await db.query("ROLLBACK");throw e;}
   total+=items.length;if(number%50===0){report.vectorChunks=total;await writeFile(reportPath,JSON.stringify(report,null,2));console.log(JSON.stringify({phase:"vector-import",chunks:total,total:index.chunks}));}
  }
  if(number!==index.files.length||total!==index.chunks)throw Error("PROMOTE_VECTOR_COVERAGE");
  const count=Number((await db.query('SELECT count(*) AS n FROM "BrainQwenVector" WHERE "generationId"=$1',[id])).rows[0].n);if(count!==total)throw Error("PROMOTE_VECTOR_COUNT");
  const methods=chunkDocuments(reviewedRagCorpus,new Date(manifest.snapshotAt));
  await stamp(db,prefix+":method-cards",{documents:reviewedRagCorpus,chunks:methods});
  await db.query(`UPDATE "BrainCorpusGeneration" SET state='indexed' WHERE id=$1 AND state='imported'`,[id]);
  report.state="indexed-awaiting-four-language-validation";report.vectorChunks=total;
  return report;
 }finally {
  if(before && canonical(await protectExisting(db))!==canonical(before)){report.protectedStateChanged=true;report.state="requires-owner-review-protected-state-changed";}
  report.at=new Date().toISOString();await writeFile(reportPath,JSON.stringify(report,null,2));await db.end();
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const directory=resolve(process.argv[2]??"");let connection="";
 try {connection=await hiddenInput();const result=await transferCorpus(connection,directory,false);console.log(JSON.stringify(result));}
 catch(e){console.error(e instanceof Error&&/^PROMOTE_[A-Z_]+$/.test(e.message)?e.message:"PROMOTE_FAILED_DETAILS_WITHHELD");process.exitCode=1;}finally{connection="";}
}
