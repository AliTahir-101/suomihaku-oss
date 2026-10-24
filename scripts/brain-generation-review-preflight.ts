import {Client} from "pg";
import {readFile,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {hiddenInput,checkTarget} from "./brain-corpus-promote";
import {checkedCandidate,reviewCandidates} from "./brain-generation-review-reader";
import {hash} from "./corpus-portable";
const directory=resolve(process.argv[2]);let connection="";let db:Client|undefined;
try{
 connection=await hiddenInput();checkTarget(connection);const binding=JSON.parse(await readFile(join(directory,"binding.json"),"utf8"));
 db=new Client({connectionString:connection,query_timeout:10000,connectionTimeoutMillis:15000});await db.connect();const generation="qwen-"+binding.bindingHash.slice(0,24);
 const checks=[];
 for(const kind of ["webChunks","ptvChunks"] as const){
  const before=Date.now();const empty=await reviewCandidates(db,generation,binding.space,"application guidance",Array(1024).fill(.1),kind);if(empty.candidates.length)throw Error("REVIEW_INCOMPLETE_GENERATION_VISIBLE");
  const rows=(await db.query(`SELECT p.payload,p."contentHash",c.payload->'row'->>'text' AS text,p.payload->'row'->>CASE $2 WHEN 'webChunks' THEN 'url' ELSE 'id' END AS "sourceId"
 FROM "BrainCorpusRecord" c JOIN "BrainCorpusRecord" p ON p."generationId"=c."generationId" AND p.dataset=CASE $2 WHEN 'webChunks' THEN 'webSources' ELSE 'ptvDocuments' END AND p.key=jsonb_build_array(c.payload->'row'->>CASE $2 WHEN 'webChunks' THEN 'url' ELSE 'documentId' END)::text
 WHERE c."generationId"=$1 AND c.dataset=$2 ORDER BY c.key LIMIT 2`,[generation,kind])).rows;
  for(const r of rows)checkedCandidate({...r,passages:[{text:r.text,textHash:hash(r.text)}]},kind);
  checks.push({kind,savedSourcesChecked:rows.length,incompleteGenerationHidden:true,elapsedMs:Date.now()-before});
 }
 const report={at:new Date().toISOString(),checks,hostedModelCalls:0,publicChatEnabled:false};await writeFile(join(directory,"language-reader-preflight.json"),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}catch(e){console.error(e instanceof Error&&/^[A-Z0-9_]+$/.test(e.message)?e.message:"REVIEW_PREFLIGHT_FAILED_DETAILS_WITHHELD");process.exitCode=1;}finally{connection="";await db?.end();}
