import {loadLocalDatabase} from './local-env';
import {acquireIngestionPass} from './ingestion-pass-lock';
import {PrismaClient} from '@prisma/client';
import {PrismaPg} from '@prisma/adapter-pg';
import {classifyPage,selectionVersion} from '../src/lib/brain/ingestion/selection';
import {writeFile} from 'node:fs/promises';
const local=loadLocalDatabase(), apply=process.argv.includes('--apply');
if(process.env.BRAIN_CHAT_ENABLED!=='false') throw Error('COLLECTION_REQUIRES_CHAT_DISABLED');
const db=new PrismaClient({adapter:new PrismaPg({connectionString:local.connectionString,max:2})});
let lost=false; const release=await acquireIngestionPass(local.connectionString,()=>{lost=true;});
const report={at:new Date().toISOString(),applied:apply,reviewed:0,collect:0,deferred:0,structuredMatches:0,reasons:{} as Record<string,number>};
try {
 let cursor='';
 while(true) {
  if(lost) throw Error('INGESTION_PASS_LOCK_LOST');
  const rows=await db.brainIngestNode.findMany({where:{sourceId:'suomi',kind:'page',id:{gt:cursor}},select:{id:true,url:true,state:true,lastmod:true},orderBy:{id:'asc'},take:250});
  if(!rows.length) break;
  cursor=rows.at(-1)!.id;
  const records=rows.map(r=>({...r,...classifyPage(r.url)}));
  for(const r of records) {report.reviewed++;report[r.outcome==='collect'?'collect':'deferred']++;report.reasons[r.reason]=(report.reasons[r.reason]??0)+1;}
  const ids=records.filter(r=>r.category==='directory').map(r=>r.url.split('/').at(-1)).filter(id=>/^[a-f0-9-]{36}$/.test(id??''));
  if(ids.length) {
   const [matched]=await db.$queryRaw<{n:number}[]>`SELECT count(*)::int AS n FROM jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb) r(id) WHERE EXISTS (SELECT 1 FROM "PtvEntity" e JOIN "PtvCatalogue" c ON c."currentBuildId"=e."buildId" WHERE e."contentId"=r.id)`;
   report.structuredMatches+=matched.n;
  }
  if(!apply) continue;
  await db.$transaction(async tx=>{
   await tx.$executeRaw`SELECT pg_advisory_xact_lock(747295)`;
   if(await tx.brainIngestSource.count({where:{enabled:true}})||lost) throw Error('INGEST_BATCH_ALREADY_ACTIVE');
   const json=JSON.stringify(records);
   await tx.$executeRaw`INSERT INTO "BrainIngestDecision" (id,"sourceId",url,category,outcome,reason,version,lastmod,"reviewAt") SELECT r.id,'suomi',r.url,r.category,r.outcome,r.reason,${selectionVersion},r.lastmod,NOW()+INTERVAL '7 days' FROM jsonb_to_recordset(${json}::jsonb) AS r(id text,url text,category text,outcome text,reason text,lastmod timestamptz) ON CONFLICT ("sourceId",url) DO NOTHING`;
   // Existing saved copies and failure records are preserved. Only unfetched queue entries defer.
   await tx.$executeRaw`UPDATE "BrainIngestNode" n SET state='deferred',error='SELECTION_REVIEW' FROM jsonb_to_recordset(${json}::jsonb) AS r(id text,outcome text) WHERE n.id=r.id AND r.outcome='review' AND n.state='queued' AND n."indexedAt" IS NULL AND NOT EXISTS(SELECT 1 FROM "BrainWebSource" w WHERE w.url=n.url)`;
  });
 }
 await writeFile('artifacts/ingestion-suomi-selection-review.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
} finally {await release();await db.$disconnect();}
