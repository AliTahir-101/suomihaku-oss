import places from "../weather/places-2026.json" with { type: "json" };
import type { Client } from "pg";
import {
  serviceSearchPlan,
  type ServiceShortlist,
  type ServiceCandidate,
} from "./service-discovery";
import type { PublicSelection } from "./public-chat-contract";
const stemQuery =
  "websearch_to_tsquery(CASE p.language WHEN 'fi' THEN 'finnish'::regconfig WHEN 'sv' THEN 'swedish'::regconfig WHEN 'ru' THEN 'russian'::regconfig ELSE 'english'::regconfig END,$1)";
export function ptvHybridPlan(
  p: PublicSelection,
  query: string,
  language: string,
  space: string,
  vector: number[],
) {
  if (
    !query.trim() ||
    query.length > 800 ||
    !["fi", "sv", "en", "ru"].includes(language) ||
    !space.startsWith("ollama/") ||
    space.length > 250 ||
    vector.length !== 768 ||
    vector.some((x) => !Number.isFinite(x)) ||
    !vector.some((x) => x !== 0)
  )
    throw Error("PTV_RETRIEVAL_INPUT");
  const scope = serviceSearchPlan(p).values;
  return {
    values: [
      p.detail.replaceAll("|", " OR "),
      scope[1],
      scope[2],
      scope[3],
      language,
      space,
      JSON.stringify(vector),
      places.find((place) => place.code === p.areas[0])!.name.toLowerCase(),
      (p.detail.match(/[\p{L}\p{N}]+/gu) ?? [])
        .map((t) => "\'" + t + "\':*")
        .join(" | "),
    ],
    text: `
 WITH scope AS MATERIALIZED (
 SELECT service_id,build_id,published_at,($3=ANY(municipalities)) AS municipality_match FROM brain.service_directory
 WHERE area_type='WholeCountry' OR (area_type='WholeCountryExceptAland' AND $2<>'21') OR $3=ANY(municipalities) OR $2=ANY(regions) OR counties && $4::text[]
 ), lexical_keys AS MATERIALIZED (
 SELECT document_id,ordinal FROM brain.ptv_search_keys
 WHERE tokens @@ websearch_to_tsquery('simple',$1) OR tokens @@ $9::tsquery
 OR (language='fi' AND fts @@ websearch_to_tsquery('finnish',$1))
 OR (language='sv' AND fts @@ websearch_to_tsquery('swedish',$1))
 OR (language='en' AND fts @@ websearch_to_tsquery('english',$1))
 OR (language='ru' AND fts @@ websearch_to_tsquery('russian',$1))
 ), scoped_keys AS MATERIALIZED (
 SELECT k.document_id,k.ordinal FROM lexical_keys k
 JOIN brain.ptv_document_keys d USING(document_id) JOIN scope s USING(service_id,build_id)
 ), lexical_hits AS MATERIALIZED (
 SELECT p.document_id,p.service_id,p.build_id,p.title,p.language,p.sections,p.fts,p.tokens
 FROM scoped_keys k JOIN brain.service_passages p USING(document_id,ordinal)
 WHERE p.space=$6
 ), lexical AS MATERIALIZED (
 SELECT p.document_id,p.service_id,bool_or(s.municipality_match) AS municipality_match,bool_or(position($8 in lower(p.title||' '||coalesce(p.sections->0->>'text','')))>0) AS place_mentioned,max(ts_rank_cd(p.fts,${stemQuery})+ts_rank_cd(p.tokens,$9::tsquery)) AS score
 FROM lexical_hits p JOIN scope s USING(service_id,build_id)
 GROUP BY p.document_id,p.service_id ORDER BY place_mentioned DESC,municipality_match DESC,score DESC,p.document_id LIMIT 40
 ), semantic_chunks AS MATERIALIZED (
 SELECT p.document_id,p.service_id,p.embedding <=> $7::vector AS distance
 FROM brain.service_passages p JOIN scope s USING(service_id,build_id)
 WHERE p.space=$6 AND p.status='ready' AND p.embedding IS NOT NULL
 ORDER BY p.embedding <=> $7::vector,p.document_id,p.ordinal LIMIT 160
 ), semantic AS MATERIALIZED (
 SELECT document_id,service_id,min(distance) AS distance FROM semantic_chunks
 GROUP BY document_id,service_id ORDER BY distance,document_id LIMIT 40
 ), ranks AS (
 SELECT document_id,service_id,1.0/(60+row_number() OVER(ORDER BY place_mentioned DESC,municipality_match DESC,score DESC,document_id)) AS score FROM lexical
 UNION ALL SELECT document_id,service_id,1.0/(60+row_number() OVER(ORDER BY distance,document_id)) FROM semantic
 ), fused AS (
 SELECT document_id,service_id,sum(score) AS score FROM ranks GROUP BY document_id,service_id
 ), unique_services AS (
 SELECT DISTINCT ON(service_id) document_id,service_id,score FROM fused ORDER BY service_id,score DESC,document_id
 ), best AS MATERIALIZED (
 SELECT * FROM unique_services ORDER BY score DESC,service_id LIMIT 13
 ) SELECT b.service_id,p.title AS name,p.build_id,s.published_at,s.municipality_match,
 left(coalesce(p.sections->0->>'text',''),700) AS summary,left(coalesce((SELECT string_agg(z->>'text',E'\\n') FROM jsonb_array_elements(p.sections) z WHERE z->>'heading' LIKE '% > conditions'),''),2000) AS conditions,
 p.text AS evidence,p.language AS source_language,p.source_url,p.source_published_at,p.fingerprint,p.status AS index_status
 FROM best b JOIN scope s USING(service_id)
 JOIN LATERAL (
 SELECT q.* FROM brain.service_passages q WHERE q.document_id=b.document_id
 ORDER BY (q.tokens @@ websearch_to_tsquery('simple',$1)) DESC,
 CASE WHEN q.embedding IS NOT NULL THEN q.embedding <=> $7::vector ELSE 2 END,q.ordinal LIMIT 1
 ) p ON true
 ORDER BY b.score DESC,(p.language=$5) DESC,b.service_id`,
  };
}
export async function findHybridServices(
  db: Pick<Client, "query">,
  p: PublicSelection,
  query: string,
  language: string,
  space: string,
  vector: number[],
): Promise<ServiceShortlist> {
  const plan = ptvHybridPlan(p, query, language, space, vector);
  const result = await db.query(plan.text, plan.values);
  return {
    candidates: result.rows.slice(0, 12) as ServiceCandidate[],
    truncated: result.rows.length > 12,
  };
}
