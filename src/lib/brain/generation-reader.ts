/** Inactive-generation review only. Does not change public app readers or activation. */
import type { Client } from "pg";
import {createHash} from "node:crypto";
import {canonicalPreparation as canonical} from "./prepared-catalogue";
const hash=(value:string)=>createHash("sha256").update(value).digest("hex");
import {currentExtraction,cachePermitted} from "./web-cache-policy";
import {sourceChunks,type SourceSection} from "./source-extraction";
import {publicQuery} from "./web-policy";
export type GenerationCandidate={url:string;title:string;passages:string[];pageContext:string;fingerprint:string;retrievedAt:string;language:string;kind:string;sourceId:string};
export function reviewQuery(generation:string,space:string,query:string,vector:number[],kind:"webChunks"|"ptvChunks") {
 if(!/^qwen-[a-f0-9]{24}$/.test(generation)||!/^cloudflare\/@cf\/qwen\/qwen3-embedding-0\.6b\/[a-zA-Z0-9:._-]+\/1024\/qwen-query-document-v1$/.test(space)||!["webChunks","ptvChunks"].includes(kind)||vector.length!==1024||vector.some(v=>!Number.isFinite(v))||!vector.some(v=>v!==0))throw Error("GENERATION_REVIEW_INPUT");
 publicQuery(query);
 return {values:[generation,space,query,JSON.stringify(vector),kind],text:`
 WITH eligible AS MATERIALIZED (SELECT id FROM "BrainCorpusGeneration" WHERE id=$1 AND space=$2 AND state IN ('indexed','validated','active')),
 semantic AS MATERIALIZED (SELECT v.id,v."sourceId",row_number() OVER(ORDER BY v.embedding <=> $4::vector) AS rank FROM "BrainQwenVector" v
 WHERE v."generationId"=$1 AND v.kind=$5 AND EXISTS(SELECT 1 FROM eligible) ORDER BY v.embedding <=> $4::vector LIMIT 160),
 lexical AS MATERIALIZED (SELECT v.id,v."sourceId",row_number() OVER(ORDER BY ts_rank_cd(v.tokens,websearch_to_tsquery('simple',$3)) DESC,v.id) AS rank FROM "BrainQwenVector" v
 WHERE v."generationId"=$1 AND v.kind=$5 AND EXISTS(SELECT 1 FROM eligible) AND v.tokens @@ websearch_to_tsquery('simple',$3)
 ORDER BY ts_rank_cd(v.tokens,websearch_to_tsquery('simple',$3)) DESC,v.id LIMIT 40),
 scores AS (SELECT "sourceId",1.0/(60+rank) AS score FROM semantic UNION ALL SELECT "sourceId",1.0/(60+rank) FROM lexical),
 best AS MATERIALIZED (SELECT "sourceId",sum(score) AS score FROM scores GROUP BY "sourceId" ORDER BY score DESC,"sourceId" LIMIT 13)
 SELECT b."sourceId",b.score,p.payload,p."contentHash",chunks.passages FROM best b
 JOIN "BrainCorpusRecord" p ON p."generationId"=$1 AND p.dataset=CASE $5 WHEN 'webChunks' THEN 'webSources' ELSE 'ptvDocuments' END AND p.key=jsonb_build_array(b."sourceId")::text
 JOIN LATERAL(SELECT jsonb_agg(jsonb_build_object('text',x.text,'textHash',x."textHash") ORDER BY x.score DESC,x.id) AS passages FROM
 (SELECT v.id,v.text,v."textHash",coalesce(s.score,0) AS score FROM "BrainQwenVector" v
 LEFT JOIN (SELECT id,sum(score) AS score FROM (
   SELECT id,1.0/(60+rank) AS score FROM semantic
   UNION ALL SELECT id,1.0/(60+rank) AS score FROM lexical
 ) r GROUP BY id) s ON s.id=v.id
 WHERE v."generationId"=$1 AND v.kind=$5 AND v."sourceId"=b."sourceId"
 ORDER BY coalesce(s.score,0) DESC,v.embedding <=> $4::vector,v.id LIMIT 3) x) chunks ON true ORDER BY b.score DESC,b."sourceId"`};
}
export function checkedCandidate(raw:{sourceId:string;payload:{row:Record<string,unknown>};contentHash:string;passages:{text:string;textHash:string}[]},kind:string):GenerationCandidate {
 if(hash(canonical(raw.payload))!==raw.contentHash)throw Error("GENERATION_SOURCE_HASH");
 const r=raw.payload.row,ptv=kind==="ptvChunks";
 if((ptv?r.id:r.url)!==raw.sourceId || (ptv&&r.status!=="ready"))throw Error("GENERATION_SOURCE_IDENTITY");
 const url=String(ptv?r.sourceUrl:r.url);
 if(!cachePermitted(url))throw Error("GENERATION_SOURCE_POLICY");
 if(typeof r.fingerprint!=="string"||!currentExtraction(r.fingerprint,r.sections))throw Error("GENERATION_SOURCE_FINGERPRINT");
 const sections=r.sections as SourceSection[],allowed=new Set(sourceChunks(sections));
 if(raw.passages.length<1||raw.passages.length>3||raw.passages.some(p=>hash(p.text)!==p.textHash||!allowed.has(p.text)))throw Error("GENERATION_PASSAGE_IDENTITY");
 const retrievedAt=String(ptv?r.indexedAt:r.fetchedAt);
 if(!Number.isFinite(Date.parse(retrievedAt))||Date.parse(retrievedAt)>Date.now())throw Error("GENERATION_SOURCE_DATE");
 return {url,title:String(r.title),passages:raw.passages.map(p=>p.text),pageContext:sections.filter(s=>s.kind!=="navigation").slice(0,2).map(s=>s.heading+"\n"+s.text).join("\n"),fingerprint:r.fingerprint,retrievedAt,language:String(r.language),kind,sourceId:raw.sourceId};
}
export async function reviewCandidates(db:Client,generation:string,space:string,query:string,vector:number[],kind:"webChunks"|"ptvChunks") {
 const plan=reviewQuery(generation,space,query,vector,kind);
 await db.query("BEGIN READ ONLY");
 try {
  await db.query("SET LOCAL statement_timeout = '5000'");await db.query("SET LOCAL hnsw.ef_search = 160");
  const result=await db.query(plan.text,plan.values);await db.query("COMMIT");
  const candidates:GenerationCandidate[]=[],rejected:{sourceId:string;reason:string}[]=[];
  for(const row of result.rows.slice(0,12)) {try{candidates.push(checkedCandidate(row,kind));}catch(e){rejected.push({sourceId:row.sourceId,reason:e instanceof Error?e.message:"GENERATION_INVALID"});}}
  return {candidates,rejected,truncated:result.rows.length>12};
 }catch(e){await db.query("ROLLBACK");throw e;}
}
