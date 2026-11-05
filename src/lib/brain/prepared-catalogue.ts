/** Explicit preparation reference for review. No active pointer or public-chat switch. */
import "server-only";
import {createHash} from "node:crypto";
import type {Client} from "pg";
import {semanticCatalogue,semanticCatalogueVersion} from "./semantic-catalogue";
import datasets from "./public-datasets.json";
import {checkedPreparedDependencies,preparedConceptDependencies,type PreparedDependencies} from "./prepared-dependencies";
export function canonicalPreparation(value:unknown):string {
 if(Array.isArray(value))return "["+value.map(canonicalPreparation).join(",")+"]";
 if(value&&typeof value==="object")return "{"+Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>JSON.stringify(k)+":"+canonicalPreparation(v)).join(",")+"}";
 const text=JSON.stringify(value);if(text===undefined)throw Error("PREPARATION_UNDEFINED");return text;
}
export function checkedPreparedRecord(text:string){
 if(Buffer.byteLength(text)>8*1024**2)throw Error("PREPARATION_RECORD_BOUND");
 const envelope=JSON.parse(text);
 if(envelope.hash!==createHash("sha256").update(canonicalPreparation(envelope.payload)).digest("hex"))throw Error("PREPARATION_RECORD_HASH");
 return envelope.payload;
}
export async function preparedRecord(db:Client,key:string){
 const rows=(await db.query(`SELECT CASE WHEN octet_length(value)<=8388608 THEN value ELSE NULL END AS value FROM "AppMetadata" WHERE key=$1 LIMIT 1`,[key])).rows;
 if(!rows[0]?.value)throw Error("PREPARATION_RECORD_MISSING_OR_OVERSIZED");return checkedPreparedRecord(rows[0].value);
}
export function preparationPrefix(generation:string,id:string){if(!/^qwen-[a-f0-9]{24}$/.test(generation)||! /^[a-f0-9]{24}$/.test(id))throw Error("PREPARATION_REFERENCE");return `brain-preparation:${generation}:${id}`;}
export async function checkPreparedPublication(db:Client,generation:string,id:string,scope?:PreparedDependencies){
 const dependencies=scope===undefined?undefined:checkedPreparedDependencies(scope);
 const prefix=preparationPrefix(generation,id),binding=await preparedRecord(db,prefix+":binding"),ready=await preparedRecord(db,prefix+":ready");
 if(binding.version!==1||binding.generation!==generation||ready.id!==id||ready.generation!==generation||ready.status!=="prepared-for-review"||ready.semanticCatalogueVersion!==semanticCatalogueVersion)throw Error("PREPARATION_BINDING");
 if(createHash("sha256").update(canonicalPreparation(binding)).digest("hex").slice(0,24)!==id)throw Error("PREPARATION_ID_HASH");
 let expected=binding.snapshot;
 if(dependencies){
  if(!expected||typeof expected!=="object"||Object.keys(expected).sort().join()!=="datasets,ptv,weather"||!Array.isArray(expected.datasets)||!Array.isArray(expected.weather)||!Array.isArray(expected.ptv)||expected.datasets.length>1000||expected.weather.length>1||expected.ptv.length>1)throw Error("PREPARATION_BINDING");
  const selected=expected.datasets.filter((row:{key?:unknown})=>typeof row?.key==="string"&&dependencies.datasets.includes(row.key));
  if(selected.length!==dependencies.datasets.length||new Set(selected.map((row:{key:string})=>row.key)).size!==selected.length)throw Error("PREPARATION_BINDING");
  expected={datasets:selected,weather:dependencies.weather?expected.weather:[],ptv:dependencies.ptv?expected.ptv:[]};
 }
 const current={datasets:dependencies?(dependencies.datasets.length?(await db.query(`SELECT d.key,d."currentVersionId" AS version,v."sourceMode" AS mode,v."contentHash" AS fingerprint FROM "StatisticDataset" d LEFT JOIN "StatisticVersion" v ON v.id=d."currentVersionId" WHERE d.key=ANY($1::text[]) ORDER BY d.key LIMIT ${dependencies.datasets.length+1}`,[dependencies.datasets])).rows:[]):(await db.query('SELECT d.key,d."currentVersionId" AS version,v."sourceMode" AS mode,v."contentHash" AS fingerprint FROM "StatisticDataset" d LEFT JOIN "StatisticVersion" v ON v.id=d."currentVersionId" ORDER BY d.key LIMIT 1001')).rows,
 weather:!dependencies||dependencies.weather?(await db.query('SELECT build_id,start_day,end_day,published_at FROM brain.weather_publication ORDER BY build_id LIMIT 2')).rows:[],
 ptv:!dependencies||dependencies.ptv?(await db.query('SELECT c.key,b.id,b.status,b."publishedAt" FROM "PtvCatalogue" c LEFT JOIN "PtvBuild" b ON b.id=c."currentBuildId" WHERE c.key=$1 LIMIT 1',["finland-v1-live"])).rows:[]};
 if(canonicalPreparation(JSON.parse(JSON.stringify(current)))!==canonicalPreparation(expected))throw Error("PREPARATION_PUBLICATION_CHANGED");
 const g=(await db.query('SELECT id,state,space,"archiveHash" FROM "BrainCorpusGeneration" WHERE id=$1 LIMIT 1',[generation])).rows[0];
 if(!g||g.space!==binding.space||g.archiveHash!==binding.archiveHash||!["imported","indexed","validated","active"].includes(g.state))throw Error("PREPARATION_CORPUS_CHANGED");
 return {prefix,binding,ready,corpus:{generation,space:g.space,state:g.state,indexReady:["indexed","validated","active"].includes(g.state)}};
}
export async function preparedRead<T>(db:Client,ref:{generation:string;id:string},read:(checked:Awaited<ReturnType<typeof checkPreparedPublication>>)=>Promise<T>,scope?:PreparedDependencies){
 if(scope!==undefined)checkedPreparedDependencies(scope);
 await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
 try{await db.query("SET LOCAL statement_timeout='3000'");await db.query("SET LOCAL transaction_timeout='10s'");const result=await read(await checkPreparedPublication(db,ref.generation,ref.id,scope));await db.query("COMMIT");return result;}catch(e){await db.query("ROLLBACK");throw e;}
}

type Coverage={measure_code:string;period:string;status:string;unit:string|null;areas:string[];rows:number;null_rows:number;source_updated_at:string|null;retrieved_at:string|null};
export function coverageSummary(profile:{dataset:string;version:string|null;status:string;rows?:number;coverage?:Coverage[]}){
 const coverage=profile.coverage??[];
 return {dataset:profile.dataset,version:profile.version,status:profile.status,rows:profile.rows??0,
 periods:[...new Set(coverage.map(c=>c.period))].sort(),
 areaCodes:[...new Set(coverage.flatMap(c=>c.areas))].sort(),
 measures:[...new Set(coverage.map(c=>c.measure_code))].sort().map(code=>{const groups=coverage.filter(c=>c.measure_code===code);return {code,units:[...new Set(groups.map(c=>c.unit))],periods:[...new Set(groups.map(c=>c.period))].sort(),areaCount:new Set(groups.flatMap(c=>c.areas)).size,missingRows:groups.reduce((n,c)=>n+c.null_rows,0),statuses:[...new Set(groups.map(c=>c.status))],sourceUpdatedAt:[...new Set(groups.map(c=>c.source_updated_at))],retrievedAt:[...new Set(groups.map(c=>c.retrieved_at))]};}),
 caveat:"Area counts are observed codes, not proof of full municipal coverage or all dimension combinations. Null units remain unknown. This metadata cannot supply an answer value; use the approved typed reader."};
}
export async function preparedCatalogueContext(db:Client,generation:string,id:string,concepts:string[]){
 if(!Array.isArray(concepts))throw Error("PREPARATION_CONCEPTS");
 const selectedConcepts=Object.freeze([...concepts]);
 if(selectedConcepts.length>semanticCatalogue.length||new Set(selectedConcepts).size!==selectedConcepts.length||selectedConcepts.some(id=>!semanticCatalogue.some(c=>c.id===id)))throw Error("PREPARATION_CONCEPTS");
 const dependencies=preparedConceptDependencies(selectedConcepts);
 return preparedRead(db,{generation,id},async checked=>{
 const context:Record<string,unknown>={};
 for(const concept of selectedConcepts){
  const cap=semanticCatalogue.find(c=>c.id===concept)!;
  if(cap.scope==="text") {const corpus=await preparedRecord(db,checked.prefix+":corpus");context[concept]={...checked.corpus,counts:corpus.counts,publishers:corpus.publishers,ptv:corpus.ptv,ptvSource:"frozen-generation",notice:"Held records remain excluded. PTV material belongs to the frozen corpus, not the current live directory. A verified snapshot is not evidence of current facts or relevance."};continue;}
  if(cap.topic==="weather-ranking"){const weather=await preparedRecord(db,checked.prefix+":weather");context[concept]={publication:weather.publication,stationYearGroups:weather.coverage.length,notice:weather.notice};continue;}
  const selected=Object.entries(datasets).filter(([,d])=>d.topic===cap.topic||(cap.topic==="migration-ranking"&&d.topic==="arrivals"));
  const profiles=[];for(const [dataset] of selected)profiles.push(coverageSummary(await preparedRecord(db,checked.prefix+":dataset:"+dataset)));context[concept]=profiles;
 }
 if(Buffer.byteLength(JSON.stringify(context))>48000)throw Error("PREPARATION_CONTEXT_BOUND");
 return context;
 },dependencies);
}
