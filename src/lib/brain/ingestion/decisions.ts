import { embeddingRequest } from "../embedding-contract";
import type { PrismaClient, BrainIngestNode } from '@prisma/client';
import { assertClaim } from './store';
import { classifyPage, compareSourceFreshness, reportedPageUpdate, selectionVersion } from './selection';
import { cachePermitted, prepareSavedPage, savedFresh, currentExtraction } from '../web-cache-policy';
import type { WebPage } from '../web-search';
// Exact complete evidence is required to skip. Vector similarity alone is never sufficient.
export async function recordPageDecision(db:PrismaClient,node:BrainIngestNode,page:WebPage,httpModified:string|null) {
  const prepared=prepareSavedPage(page), reportedUpdatedAt=reportedPageUpdate(page.html), now=new Date();
  const space=embeddingRequest(process.env,["source"],"document").space;
  const candidates=await db.$queryRaw<{url:string;fingerprint:string;sections:unknown;language:string;checkedAt:Date;reportedUpdatedAt:Date|null}[]>`
 SELECT w.url,w.fingerprint,w.sections,w.language,w."checkedAt",d."reportedUpdatedAt"
 FROM "BrainWebSource" w LEFT JOIN "BrainIngestDecision" d ON d.url=w.url
 WHERE w.fingerprint=${prepared.fingerprint} AND w.url<>${page.url} AND w.language=${prepared.language} AND w.space=${space} AND EXISTS(SELECT 1 FROM "BrainWebChunk" c WHERE c.url=w.url)
 ORDER BY w."checkedAt" DESC,w.url LIMIT 5`;
  const equivalent=candidates.find(c=>cachePermitted(c.url)&&savedFresh(c.checkedAt)&&currentExtraction(c.fingerprint,c.sections)&&compareSourceFreshness(reportedUpdatedAt,c.reportedUpdatedAt)!=='newer');
  // Preserve an already saved URL even when another source is equivalent.
  const existing=await db.brainWebSource.count({where:{url:page.url}});
  const skip=!!equivalent && !existing;
  await db.$transaction(async tx=>{
    await assertClaim(tx,node.id,node.claim!);
    if (skip && equivalent) {
      const current=await tx.$queryRaw<{fingerprint:string;checkedAt:Date}[]>`SELECT fingerprint,"checkedAt" FROM "BrainWebSource" WHERE url=${equivalent.url} FOR SHARE`;
      if(current[0]?.fingerprint!==equivalent.fingerprint || !savedFresh(current[0].checkedAt)) throw Error('SOURCE_DUPLICATE_CHANGED');
    }
    const data={...classifyPage(page.url), outcome:skip?'duplicate':'collect',reason:skip?'identical-complete-evidence':'additional-or-unconfirmed-evidence',version:selectionVersion,
      lastmod:node.lastmod,reportedUpdatedAt,httpModified,fingerprint:prepared.fingerprint,
      equivalentUrl:equivalent?.url??null,equivalentFingerprint:equivalent?.fingerprint??null,checkedAt:now,reviewAt:new Date(+now+7*86400000)};
    await tx.brainIngestDecision.upsert({where:{id:node.id},create:{id:node.id,sourceId:node.sourceId,url:node.url,...data},update:data});
  });
  return {skip, equivalentUrl:equivalent?.url??null};
}
